import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../services/apiService';
import { ENDPOINTS, STORAGE_KEYS } from '../constants';
import { getDateInputValue } from '../utils/dateUtils';
import DiagnosticTestSelector from './DiagnosticTestSelector';
import { usePayment } from './MyAppointments/hooks/usePayment';
import { AppointmentModals } from './MyAppointments/components/AppointmentModals';

const readStoredValue = (key) => {
  try {
    const storedValue = localStorage.getItem(key);
    return storedValue ? JSON.parse(storedValue) : null;
  } catch (error) {
    console.error(`Failed to read ${key}`, error);
    return null;
  }
};

const getPatientName = (patient) =>
  patient?.patientFullName || patient?.patientName || patient?.name || 'Current patient';

const getTestCategory = (test) =>
  test.investigationTypeName || test.categoryName || test.investigationType || 'Others';

const getTestPrice = (test) => Number(test.price ?? test.actualCost) || 0;

const mapInvestigation = (test) => ({
  id: test.investigationId,
  selectionKey: `i-${test.investigationId}`,
  name: test.investigationName,
  price: getTestPrice(test),
  category: getTestCategory(test),
  description: test.description || test.investigationDesc || '',
  type: 'i',
  tab: 'All Tests'
});

export default function BookLabTest({ initialMode = 'lab' }) {
  const navigate = useNavigate();
  const patient = useMemo(() => readStoredValue(STORAGE_KEYS.PATIENT_DETAILS), []);
  const hospital = useMemo(() => readStoredValue(STORAGE_KEYS.SELECTED_HOSPITAL), []);
  const [mode, setMode] = useState(initialMode);
  const [currentStep, setCurrentStep] = useState(1);
  const [tests, setTests] = useState([]);
  const [selectedTestIds, setSelectedTestIds] = useState([]);
  const [isLoadingTests, setIsLoadingTests] = useState(true);
  const [testLoadError, setTestLoadError] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(getDateInputValue());
  const [bookingError, setBookingError] = useState('');
  const [paymentGatewayError, setPaymentGatewayError] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [paymentGateways, setPaymentGateways] = useState([]);
  const [isLoadingPaymentGateways, setIsLoadingPaymentGateways] = useState(true);
  const [bookingRecord, setBookingRecord] = useState(null);
  const [pendingPaymentAppointment, setPendingPaymentAppointment] = useState(null);

  const patientGender = (patient?.genderName || patient?.gender || '').toLowerCase();
  const genderCode = patientGender.startsWith('f') ? 'f' : 'm';
  const patientId = patient?.id ?? patient?.patientId;
  const isRadiology = mode === 'radiology';
  const pageTitle = isRadiology ? 'Book Radiology Test' : 'Book Lab Test';
  const paymentPatient = patient
    ? { ...patient, patientId: patient.patientId ?? patientId }
    : { patientId };
  const closePaymentModal = () => setPendingPaymentAppointment(null);
  const {
    isProcessingPayment,
    paymentMethod,
    setPaymentMethod,
    handleProcessPayment
  } = usePayment({
    patientDetails: paymentPatient,
    showToast: (message, type = 'success') => {
      if (type === 'error') setBookingError(message);
    },
    closeModal: closePaymentModal,
    onPaymentSuccess: () => {
      setBookingError('');
      setIsConfirmed(true);
      setCurrentStep(3);
    }
  });

  useEffect(() => {
    let ignore = false;
    const fetchPaymentGateways = async () => {
      setIsLoadingPaymentGateways(true);
      try {
        const response = await apiService.get(ENDPOINTS.MASTER.PAYMENT_GATEWAY);
        const razorpayGateways = response?.response?.filter(gateway => gateway.gatewayCode === 'RAZORPAY') || [];
        if (!ignore) {
          setPaymentGateways(razorpayGateways);
          if (razorpayGateways.length) setPaymentMethod(razorpayGateways[0].gatewayCode);
          else setPaymentGatewayError('Online payment is unavailable. You can still choose Pay at Hospital.');
        }
      } catch (error) {
        console.error('Failed to load payment gateways', error);
        if (!ignore) setPaymentGatewayError('Unable to load online payment methods. You can still choose Pay at Hospital.');
      } finally {
        if (!ignore) setIsLoadingPaymentGateways(false);
      }
    };
    fetchPaymentGateways();
    return () => {
      ignore = true;
    };
  }, [setPaymentMethod]);

  const loadTests = async () => {
    setIsLoadingTests(true);
    setTestLoadError('');
    try {
      const query = new URLSearchParams({ genderApplicable: genderCode });
      if (isRadiology) query.set('radioFlag', 'true');
      const investigationResponse = await apiService.get(
        `${ENDPOINTS.MASTER.GET_INVESTIGATIONS_PRICE}?${query.toString()}`
      );
      if (!Array.isArray(investigationResponse?.response)) {
        throw new Error(`The ${mode} test list was not returned by the server.`);
      }

      const investigationTests = investigationResponse.response.map(mapInvestigation);
      if (isRadiology) {
        setTests(investigationTests);
        return;
      }

      const packageResponse = await apiService.get(ENDPOINTS.MASTER.GET_PACKAGES);
      if (!Array.isArray(packageResponse?.response)) {
        throw new Error('The lab package list was not returned by the server.');
      }
      const packages = packageResponse.response.map(pkg => ({
        id: pkg.packageId,
        selectionKey: `p-${pkg.packageId}`,
        name: pkg.packName,
        price: Number(pkg.actualCost) || 0,
        category: pkg.categoryName || 'Profile Tests',
        description: pkg.description || '',
        type: 'p',
        tab: pkg.packageType?.toLowerCase().includes('health') ? 'Health Checkups' : 'Popular Packages'
      }));
      setTests([...investigationTests, ...packages]);
    } catch (error) {
      console.error(`Failed to load ${mode} tests`, error);
      setTestLoadError(error?.message || error?.data?.message || `Unable to load ${mode} tests.`);
    } finally {
      setIsLoadingTests(false);
    }
  };

  useEffect(() => {
    setSelectedTestIds([]);
    setCurrentStep(1);
    setIsConfirmed(false);
    setBookingError('');
    loadTests();
  }, [mode, genderCode]);

  const selectedTests = useMemo(
    () => tests.filter(test => selectedTestIds.includes(test.selectionKey)),
    [tests, selectedTestIds]
  );
  const totalPrice = selectedTests.reduce((total, test) => total + test.price, 0);

  const switchMode = (nextMode) => {
    if (mode === nextMode) return;
    setMode(nextMode);
  };

  const toggleTest = (testId) => {
    setSelectedTestIds(current => current.includes(testId)
      ? current.filter(id => id !== testId)
      : [...current, testId]);
  };

  const prepareOnlinePayment = async (record) => {
    const billingType = record.mode === 'radiology' ? 'RAD_SC' : 'LAB_SC';
    const billingResponse = await apiService.get(
      `${ENDPOINTS.BILLING.GET_LAB_RADIOLOGY_BILLING_DETAILS}/${record.billHdId}?serviceCategoryCode=${billingType}`
    );
    const billingInfo = Array.isArray(billingResponse?.response)
      ? billingResponse.response[0]
      : billingResponse?.response;
    const detailsTotal = billingInfo?.details?.reduce(
      (sum, item) => sum + (Number(item.netAmount) || 0),
      0
    );
    const amount = Number(
      billingInfo?.amount ??
      billingInfo?.netAmount ??
      billingInfo?.billingAmount ??
      detailsTotal
    );
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Unable to determine the amount due from billing details.');
    }

    setPendingPaymentAppointment({
      id: record.billHdId,
      billHdId: record.billHdId,
      type: record.mode,
      amount,
      testName: record.tests.map(test => test.name).join(', '),
      department: record.mode === 'radiology' ? 'Radiology' : 'Laboratory',
      hospital: hospital?.hospitalName || 'Selected hospital',
      date: record.appointmentDate,
      dayTime: ''
    });
  };

  const handleBooking = async (paymentOption) => {
    if (!selectedTests.length) {
      setBookingError('Please select at least one test.');
      return;
    }
    if (!patientId) {
      setBookingError('Patient details are missing. Please sign in again before booking.');
      return;
    }

    setIsBooking(true);
    setBookingError('');
    try {
      const bookingFingerprint = `${mode}|${appointmentDate}|${selectedTests.map(test => test.selectionKey).sort().join(',')}`;
      let record = bookingRecord?.fingerprint === bookingFingerprint ? bookingRecord : null;

      if (!record) {
        const payload = {
          patient: isRadiology ? (patient || { id: patientId }) : null,
          patientId,
          investigationReq: selectedTests.map(test => ({
            id: test.id,
            appointmentDate,
            checkStatus: true,
            actualAmount: test.price || 1,
            discountedAmount: 0,
            type: test.type
          }))
        };
        const response = isRadiology
          ? await apiService.put(ENDPOINTS.APPOINTMENTS.BOOK_RADIOLOGY_TEST, payload)
          : await apiService.post(ENDPOINTS.APPOINTMENTS.BOOK_LAB_TEST, payload);
        const billHdId = response?.response?.billinghdId ??
          response?.response?.billingHdId ??
          response?.billingHdId ??
          response?.billingHeaderIds?.[0];
        if (!billHdId) {
          throw new Error(response?.message || response?.response?.msg || 'The server did not return a billing header ID.');
        }
        record = {
          billHdId,
          mode,
          appointmentDate,
          tests: selectedTests,
          fingerprint: bookingFingerprint
        };
        setBookingRecord(record);
      }

      if (paymentOption === 'pay-now') {
        await prepareOnlinePayment(record);
        return;
      }

      setIsConfirmed(true);
      setCurrentStep(3);
    } catch (error) {
      console.error(`Booking ${mode} tests failed`, error);
      setBookingError(error?.message || error?.data?.message || `Unable to book ${mode} tests. Please try again.`);
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="lab-booking-page flex-grow-1 bg-light py-4" style={{ backgroundColor: '#F8FAFC' }}>
      <div className="container-fluid px-3 px-xl-5">
        <div className="mb-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
              <h4 className="fw-bolder text-dark mb-1">{pageTitle}</h4>
              <p className="text-secondary small mb-0">
                Search &amp; select tests &rarr; Patient details &amp; date &rarr; Booking confirmation
              </p>
            </div>
            <div className="d-flex align-items-center gap-1 bg-white border border-light-subtle rounded-3 p-1 shadow-sm mt-2 mt-md-0">
              {['Select Tests', 'Details & Date', 'Confirm Booking'].map((step, index) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => {
                    if (index === 2 && !isConfirmed) return;
                    setCurrentStep(index + 1);
                  }}
                  className={`btn btn-sm px-3 py-2 rounded-2 fw-semibold ${
                    currentStep === index + 1 ? 'btn-primary' : 'btn-light text-secondary border-0'
                  }`}
                  style={{ fontSize: '0.82rem' }}
                >
                  {index + 1}. {step}
                </button>
              ))}
            </div>
          </div>

          <div className="row g-3 align-items-center">
            {[1, 2, 3].map(step => (
              <div className="col-12 col-md-4" key={step}>
                <button
                  type="button"
                  onClick={() => {
                    if (step === 3 && !isConfirmed) return;
                    setCurrentStep(step);
                  }}
                  className={`btn text-start w-100 d-flex align-items-center gap-3 p-3 rounded-3 border ${
                    currentStep === step ? 'bg-white border-primary shadow-sm' : 'bg-white border-light-subtle'
                  }`}
                >
                  <span className={`rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0 ${
                    currentStep === step ? 'bg-primary' : step < currentStep ? 'bg-success' : 'bg-secondary'
                  }`} style={{ width: 36, height: 36 }}>
                    {step < currentStep ? <i className="fa-solid fa-check" /> : step}
                  </span>
                  <span>
                    <strong className="d-block text-dark">
                      {step === 1 ? `Select ${isRadiology ? 'Radiology' : 'Lab'} Tests` :
                        step === 2 ? 'Patient Details & Appointment Date' : 'Booking Confirmation'}
                    </strong>
                    <small className="text-secondary">
                      {step === 1 ? 'Choose the tests or packages you need.' :
                        step === 2 ? 'Confirm your details and appointment date.' :
                          'Review and submit your booking.'}
                    </small>
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="row g-4">
          <aside className="col-12 col-md-4 col-lg-3">
            <div className="card border border-light-subtle shadow-sm rounded-3 bg-white p-3 mb-3">
              <h6 className="fw-bold text-dark mb-3 px-1">Book Appointment</h6>
              <div className="nav flex-column gap-1">
                <button
                  type="button"
                  onClick={() => navigate('/book-appointment')}
                  className="btn d-flex align-items-center w-100 text-start py-2 px-3 text-secondary border-0"
                >
                  <i className="fa-regular fa-user me-3" style={{ width: 20, textAlign: 'center' }} />
                  OPD Consultation
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('lab')}
                  className={`btn d-flex align-items-center w-100 text-start py-2 px-3 bg-transparent border-0 ${
                    !isRadiology ? 'text-dark fw-semibold' : 'text-secondary'
                  }`}
                >
                  <i className="fa-solid fa-flask me-3" style={{ width: 20, textAlign: 'center' }} />
                  Book Lab Test
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('radiology')}
                  className={`btn d-flex align-items-center w-100 text-start py-2 px-3 bg-transparent border-0 ${
                    isRadiology ? 'text-dark fw-semibold' : 'text-secondary'
                  }`}
                >
                  <i className="fa-solid fa-x-ray me-3" style={{ width: 20, textAlign: 'center' }} />
                  Book Radiology Test
                </button>
              </div>
            </div>

            {selectedTests.length > 0 && (
              <div className="card border border-light-subtle shadow-sm rounded-3 bg-white p-3">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold text-dark mb-0">Booking Summary</h6>
                  <span className="badge bg-primary rounded-pill">{selectedTests.length} tests</span>
                </div>
                <div className="small text-secondary mb-3">
                  {selectedTests.slice(0, 3).map(test => (
                    <div key={test.selectionKey} className="d-flex justify-content-between py-1 border-bottom">
                      <span className="text-truncate me-2" style={{ maxWidth: 160 }}>{test.name}</span>
                      <strong className="text-dark">₹{test.price.toLocaleString()}</strong>
                    </div>
                  ))}
                  {selectedTests.length > 3 && <div className="text-muted small pt-1">+{selectedTests.length - 3} more tests</div>}
                </div>
                <div className="d-flex justify-content-between align-items-center pt-1">
                  <span className="text-muted small">Total</span>
                  <strong className="text-primary">₹{totalPrice.toLocaleString()}</strong>
                </div>
              </div>
            )}
          </aside>

          <main className="col-12 col-md-8 col-lg-9">
            {bookingError && <div className="alert alert-danger" role="alert">{bookingError}</div>}

            {currentStep === 1 && (
              <DiagnosticTestSelector
                mode={mode}
                tests={tests}
                selectedTestIds={selectedTestIds}
                totalPrice={totalPrice}
                isLoading={isLoadingTests}
                loadError={testLoadError}
                onRetry={loadTests}
                onToggleTest={toggleTest}
                onContinue={() => {
                  setBookingError('');
                  setCurrentStep(2);
                }}
              />
            )}

            {currentStep === 2 && (
              <div className="card border border-light-subtle shadow-sm rounded-3 bg-white p-4">
                <div className="d-flex justify-content-between align-items-center mb-4">
                  <div>
                    <h5 className="fw-bold text-dark mb-1">Patient Details &amp; Appointment Date</h5>
                    <p className="text-secondary small mb-0">Confirm your details and choose an appointment date.</p>
                  </div>
                  <button type="button" onClick={() => setCurrentStep(1)} className="btn btn-link text-primary text-decoration-none fw-semibold p-0 small">
                    &larr; Modify Tests
                  </button>
                </div>

                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Patient</label>
                    <div className="form-control bg-light">{getPatientName(patient)}</div>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Hospital</label>
                    <div className="form-control bg-light">{hospital?.hospitalName || 'Selected hospital'}</div>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold" htmlFor="diagnostic-appointment-date">Appointment Date</label>
                    <input
                      id="diagnostic-appointment-date"
                      type="date"
                      className="form-control"
                      min={getDateInputValue()}
                      value={appointmentDate}
                      onChange={event => setAppointmentDate(event.target.value)}
                    />
                  </div>
                </div>

                <div className="card border-light-subtle rounded-3 p-3 bg-light mb-4">
                  <h6 className="fw-bold">{selectedTests.length} {isRadiology ? 'Radiology' : 'Lab'} Tests</h6>
                  {selectedTests.map(test => (
                    <div key={test.selectionKey} className="d-flex justify-content-between py-2 border-bottom">
                      <span>{test.name}</span>
                      <strong>₹{test.price.toLocaleString()}</strong>
                    </div>
                  ))}
                  <div className="d-flex justify-content-between pt-3">
                    <span>Appointment Date</span>
                    <strong>{appointmentDate}</strong>
                  </div>
                  <div className="d-flex justify-content-between pt-2">
                    <strong>Estimated Total</strong>
                    <strong className="text-primary">₹{totalPrice.toLocaleString()}</strong>
                  </div>
                </div>

                <div className="d-flex gap-3">
                  <button type="button" onClick={() => setCurrentStep(1)} className="btn btn-outline-secondary px-4">Back</button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingError('');
                      setCurrentStep(3);
                    }}
                    className="btn btn-primary flex-grow-1"
                    disabled={!appointmentDate}
                  >
                    Review Booking &rarr;
                  </button>
                </div>
              </div>
            )}

            {currentStep === 3 && !isConfirmed && (
              <div className="card border border-light-subtle shadow-sm rounded-3 bg-white p-4">
                <div className="mb-4">
                  <h5 className="fw-bold text-dark mb-1">Review &amp; Confirm Booking</h5>
                  <p className="text-secondary small mb-0">Check your appointment details before submitting.</p>
                </div>
                <div className="border border-light-subtle rounded-3 p-3 bg-light mb-4">
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>Patient</span><strong>{getPatientName(patient)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>Hospital</span><strong>{hospital?.hospitalName || 'Selected hospital'}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>Appointment Date</span><strong>{appointmentDate}</strong>
                  </div>
                  <div className="py-2 border-bottom">
                    <span className="d-block mb-2">Selected {isRadiology ? 'Radiology' : 'Lab'} Tests</span>
                    {selectedTests.map(test => (
                      <div key={test.selectionKey} className="d-flex justify-content-between py-1">
                        <span>{test.name}</span><strong>₹{test.price.toLocaleString()}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="d-flex justify-content-between pt-3">
                    <strong>Estimated Total</strong><strong className="text-primary">₹{totalPrice.toLocaleString()}</strong>
                  </div>
                </div>
                <div className="d-flex gap-3">
                  <button type="button" onClick={() => setCurrentStep(2)} className="btn btn-outline-secondary px-4">Back</button>
                  {paymentGatewayError && <span className="text-danger small align-self-center">{paymentGatewayError}</span>}
                  <button type="button" onClick={() => handleBooking('pay-at-hospital')} disabled={isBooking} className="btn btn-outline-primary flex-grow-1">
                    {isBooking ? (
                      <><span className="spinner-border spinner-border-sm me-2" role="status" />Booking...</>
                    ) : (
                      'Pay at Hospital'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBooking('pay-now')}
                    disabled={isBooking || isLoadingPaymentGateways || paymentGateways.length === 0}
                    className="btn btn-primary flex-grow-1"
                  >
                    {isBooking ? (
                      <><span className="spinner-border spinner-border-sm me-2" role="status" />Processing...</>
                    ) : (
                      `Pay Now ₹${totalPrice.toLocaleString()}`
                    )}
                  </button>
                </div>
              </div>
            )}

            {currentStep === 3 && isConfirmed && (
              <div className="card border border-light-subtle shadow-sm rounded-3 bg-white p-5 text-center">
                <div className="rounded-circle bg-success text-white d-flex align-items-center justify-content-center mx-auto mb-3" style={{ width: 64, height: 64 }}>
                  <i className="fa-solid fa-check fs-3" />
                </div>
                <h4 className="fw-bolder text-dark mb-1">{isRadiology ? 'Radiology' : 'Lab'} Appointment Confirmed!</h4>
                <p className="text-secondary mb-4">
                  Your {selectedTests.length} {isRadiology ? 'radiology' : 'lab'} test{selectedTests.length === 1 ? '' : 's'} have been booked.
                </p>
                <div className="border border-light-subtle rounded-3 p-3 bg-light text-start mb-4">
                  <div className="d-flex justify-content-between py-2 border-bottom">
                    <span>Appointment Date</span><strong>{appointmentDate}</strong>
                  </div>
                  {selectedTests.map(test => (
                    <div key={test.selectionKey} className="d-flex justify-content-between py-2 border-bottom">
                      <span>{test.name}</span><strong>₹{test.price.toLocaleString()}</strong>
                    </div>
                  ))}
                  <div className="d-flex justify-content-between pt-3">
                    <strong>Estimated Total</strong><strong className="text-primary">₹{totalPrice.toLocaleString()}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate(`/appointments?tab=${mode}`)}
                >
                  Go to {isRadiology ? 'Radiology' : 'Lab'} Appointments
                </button>
              </div>
            )}
          </main>
        </div>
      </div>
      {pendingPaymentAppointment && (
        <AppointmentModals
          modalType="pay"
          selectedAppointment={pendingPaymentAppointment}
          closeModal={closePaymentModal}
          paymentGateways={paymentGateways}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          handleProcessPayment={handleProcessPayment}
          isProcessingPayment={isProcessingPayment}
        />
      )}
    </div>
  );
}
