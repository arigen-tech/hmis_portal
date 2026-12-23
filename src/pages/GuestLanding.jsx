import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ENDPOINTS } from '../constants/apiEndpoints';
import { apiService } from '../services/apiService';
import Footer from '../components/Footer';
import './GuestLanding.css';

const sections = [
  { id: 'doctors', label: 'Doctors & specialties', icon: 'fa-user-doctor' },
  { id: 'lab', label: 'Laboratory', icon: 'fa-flask' },
  { id: 'radiology', label: 'Radiology', icon: 'fa-x-ray' },
];

const getErrorMessage = (error) => error?.message || 'We could not load this information. Please try again.';

const formatFee = (fee) => fee === null || fee === undefined || fee === ''
  ? 'Fee not listed'
  : `₹${Number(fee).toLocaleString('en-IN')}`;

const cleanDescription = (description = '') => description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export default function GuestLanding() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('doctors');
  const [departments, setDepartments] = useState([]);
  const [specialtyId, setSpecialtyId] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [investigations, setInvestigations] = useState([]);
  const [gender, setGender] = useState('m');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pageError, setPageError] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [doctorDetails, setDoctorDetails] = useState(null);
  const [isDoctorLoading, setIsDoctorLoading] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    apiService.get(ENDPOINTS.MASTER.GET_OPD_DEPARTMENTS, { requireAuth: false })
      .then((result) => {
        if (!isCurrent) return;
        const list = result?.response || [];
        setDepartments(list);
        if (list.length) setSpecialtyId(String(list[0].id));
      })
      .catch((error) => {
        if (isCurrent) setPageError(getErrorMessage(error));
      });
    return () => { isCurrent = false; };
  }, []);

  useEffect(() => {
    if (!specialtyId) return undefined;
    let isCurrent = true;
    setIsLoading(true);
    setPageError('');
    apiService.get(`${ENDPOINTS.APPOINTMENTS.DOCTORS_BY_SPECIALTY}?specialityId=${encodeURIComponent(specialtyId)}`, { requireAuth: false })
      .then((result) => {
        if (!isCurrent) return;
        const department = result?.response?.[0];
        setDoctors(department?.doctorResponseListList || []);
      })
      .catch((error) => {
        if (isCurrent) {
          setDoctors([]);
          setPageError(getErrorMessage(error));
        }
      })
      .finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, [specialtyId]);

  useEffect(() => {
    if (activeSection === 'doctors') return undefined;
    let isCurrent = true;
    setIsLoading(true);
    setPageError('');
    const query = new URLSearchParams({ genderApplicable: gender, ipd: 'false' });
    if (activeSection === 'radiology') query.set('radioFlag', 'true');
    apiService.get(`${ENDPOINTS.MASTER.GET_INVESTIGATIONS_PRICE}?${query.toString()}`, { requireAuth: false })
      .then((result) => {
        if (isCurrent) setInvestigations(result?.response || []);
      })
      .catch((error) => {
        if (isCurrent) {
          setInvestigations([]);
          setPageError(getErrorMessage(error));
        }
      })
      .finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, [activeSection, gender]);

  const visibleDoctors = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return doctors;
    return doctors.filter((doctor) => `${doctor.doctorName} ${doctor.specialityName}`.toLowerCase().includes(query));
  }, [doctors, search]);

  const visibleInvestigations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return investigations;
    return investigations.filter((item) => `${item.investigationName} ${item.mainChargeCodeName} ${item.sampleName || ''}`.toLowerCase().includes(query));
  }, [investigations, search]);

  const openDoctorDetails = async (doctor) => {
    setSelectedDoctor(doctor);
    setDoctorDetails(null);
    setIsDoctorLoading(true);
    try {
      const result = await apiService.get(`${ENDPOINTS.APPOINTMENTS.DOCTOR_DETAIL}?doctorId=${doctor.doctorId}`, { requireAuth: false });
      setDoctorDetails(result?.response || null);
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setIsDoctorLoading(false);
    }
  };

  const closeDoctorDetails = () => {
    setSelectedDoctor(null);
    setDoctorDetails(null);
  };

  const basicInfo = doctorDetails?.basicInfo || {};
  const doctorName = basicInfo.doctorName || selectedDoctor?.doctorName;
  const specialties = doctorDetails?.specialitiesResponseList?.map((item) => item.specialityName).filter(Boolean) || [selectedDoctor?.specialityName].filter(Boolean);
  const detailLists = [
    ['Education', doctorDetails?.education],
    ['Experience', doctorDetails?.workExperience],
    ['Clinical interests', doctorDetails?.specialtyInterests],
    ['Memberships', doctorDetails?.memberships],
    ['Awards', doctorDetails?.awardsAndDistinctions],
    ['Languages', doctorDetails?.languages],
  ].filter(([, values]) => values?.length);

  return (
    <>
      <main className="guest-page">
        <header className="guest-header">
          <a className="guest-brand" href="/" aria-label="Arigen Hospital home">
            <img src="ari-health-logo.png" alt="ARI-Health Logo" />
          </a>
          <div className="guest-header-actions">
            <span className="guest-header-note"><i className="fa-solid fa-phone" /> Care desk: <a href="tel:01204149597">0120 414 9597</a></span>
            <button type="button" className="guest-login-button" onClick={() => navigate('/login')}>
              <i className="fa-regular fa-user" /> Login
            </button>
          </div>
        </header>

        <section className='homeBannerTop'>
          <img src='ariHealthBanner.png' className='forDesktop' alt='Health care banner' />
          <img src='ariHealthBanner-lg.png' className='forTab' alt='Health care banner' />
          <img src='ariHealthBanner-sm.png' className='forMbl' alt='Health care banner' />
        </section>

        {/* <section className="guest-intro">
          <div className="guest-intro-copy">
            <p className="guest-eyebrow"><span /> ARIGEN HOSPITAL · DELHI</p>
            <h1>Care details,<br /><em>before you visit.</em></h1>
            <p className="guest-intro-text">Explore our specialists, consultation fees, laboratory tests and radiology services. No account needed to browse.</p>
            <div className="guest-trust-line">
              <span><i className="fa-solid fa-circle-check" /> Public information</span>
            </div>
          </div>
          <div className="guest-intro-stamp" aria-hidden="true">
            <span className="stamp-cross"><i className="fa-solid fa-plus" /></span>
            <span>YOUR CARE<br />STARTS HERE</span>
            <small>ARIGEN · EST. 2012</small>
          </div>
        </section> */}

        <section className="guest-explore" aria-label="Hospital services">
          <div className="guest-section-heading">
            <div>
              <p className="guest-eyebrow">EXPLORE SERVICES</p>
              <h2>Find the care you need</h2>
            </div>
            <span className="guest-section-caption">Select a service to see details and fees</span>
          </div>

          <div className="guest-explorer">
            <nav className="guest-service-nav" aria-label="Service categories">
              {sections.map((section, index) => (
                <button
                  key={section.id}
                  type="button"
                  className={`guest-service-tab ${activeSection === section.id ? 'is-active' : ''}`}
                  onClick={() => { setActiveSection(section.id); setSearch(''); setPageError(''); }}
                  aria-pressed={activeSection === section.id}
                >
                  <span className="guest-tab-index">0{index + 1}</span>
                  <i className={`fa-solid ${section.icon}`} />
                  <span>{section.label}</span>
                  <i className="fa-solid fa-arrow-right guest-tab-arrow" />
                </button>
              ))}
              <div className="guest-nav-note">
                <i className="fa-solid fa-shield-heart" />
                <span>Browse information freely. Sign in only when you are ready to book.</span>
              </div>
            </nav>

            <div className="guest-results">
              <div className="guest-results-toolbar">
                <div className="guest-results-title">
                  <span className="guest-results-kicker">{activeSection === 'doctors' ? 'OUTPATIENT CARE' : activeSection === 'lab' ? 'DIAGNOSTICS' : 'IMAGING'}</span>
                  <h3>{activeSection === 'doctors' ? 'Doctors & specialties' : activeSection === 'lab' ? 'Laboratory tests' : 'Radiology services'}</h3>
                </div>
                <label className="guest-search">
                  <i className="fa-solid fa-magnifying-glass" />
                  <input
                    type="search"
                    placeholder={activeSection === 'doctors' ? 'Search doctors' : 'Search tests'}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label="Search services"
                  />
                </label>
              </div>

              {activeSection === 'doctors' ? (
                <>
                  <div className="guest-filter-row">
                    <label htmlFor="guest-specialty">Specialty</label>
                    <select id="guest-specialty" value={specialtyId} onChange={(event) => setSpecialtyId(event.target.value)}>
                      {departments.map((department) => <option key={department.id} value={department.id}>{department.departmentName}</option>)}
                    </select>
                    {!isLoading && <span className="guest-result-count">{visibleDoctors.length} {visibleDoctors.length === 1 ? 'doctor' : 'doctors'}</span>}
                  </div>
                  {pageError && <div className="guest-inline-error" role="alert">{pageError}</div>}
                  {isLoading ? <div className="guest-empty-state"><span className="guest-loader" />Loading doctors...</div> : (
                    <div className="guest-doctor-list">
                      {visibleDoctors.map((doctor) => (
                        <article className="guest-doctor-row" key={doctor.doctorId}>
                          <div className="guest-doctor-avatar"><i className="fa-solid fa-user-doctor" /></div>
                          <div className="guest-doctor-summary">
                            <span className="guest-doctor-specialty">{doctor.specialityName || departments.find((item) => String(item.id) === specialtyId)?.departmentName}</span>
                            <h4>{doctor.doctorName}</h4>
                            <p>{doctor.yearsOfExperience ? `${doctor.yearsOfExperience} years experience` : 'Experience details available'}<span>·</span>{doctor.gender || 'Doctor'}</p>
                          </div>
                          <div className="guest-doctor-fee">
                            <small>Consultation</small>
                            <strong>{formatFee(doctor.consultancyFee)}</strong>
                          </div>
                          <button type="button" className="guest-details-button" onClick={() => openDoctorDetails(doctor)}>
                            View profile <i className="fa-solid fa-arrow-up-right-from-square" />
                          </button>
                        </article>
                      ))}
                      {!visibleDoctors.length && <div className="guest-empty-state">No doctors found for this specialty.</div>}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="guest-filter-row guest-test-filter">
                    <span className="guest-filter-label">Applicable for</span>
                    <div className="guest-gender-control" role="group" aria-label="Filter by gender">
                      <button type="button" className={gender === 'm' ? 'is-selected' : ''} onClick={() => setGender('m')} aria-pressed={gender === 'm'}>Male</button>
                      <button type="button" className={gender === 'f' ? 'is-selected' : ''} onClick={() => setGender('f')} aria-pressed={gender === 'f'}>Female</button>
                    </div>
                    {!isLoading && <span className="guest-result-count">{visibleInvestigations.length} services</span>}
                  </div>
                  {pageError && <div className="guest-inline-error" role="alert">{pageError}</div>}
                  {isLoading ? <div className="guest-empty-state"><span className="guest-loader" />Loading prices...</div> : (
                    <div className="guest-test-list">
                      <div className="guest-test-head"><span>TEST / SERVICE</span><span>SPECIMEN</span><span>FEE</span></div>
                      {visibleInvestigations.map((item) => (
                        <article className="guest-test-row" key={item.investigationId}>
                          <div><h4>{item.investigationName}</h4><small>{item.mainChargeCodeName || (activeSection === 'lab' ? 'Laboratory Services' : 'Radiology Services')}</small></div>
                          <span className="guest-test-sample">{item.sampleName || item.container || 'Details at hospital'}</span>
                          <strong>{formatFee(item.price)}</strong>
                        </article>
                      ))}
                      {!visibleInvestigations.length && <div className="guest-empty-state">No services match your search.</div>}
                    </div>
                  )}
                  <p className="guest-price-disclaimer">Displayed prices are based on the selected gender. Confirm current charges with the hospital before your visit.</p>
                </>
              )}
              <div className="guest-results-footer">
                <span>Ready to make an appointment?</span>
                <button type="button" onClick={() => navigate('/login')}>Sign in to continue <i className="fa-solid fa-arrow-right" /></button>
              </div>
            </div>
          </div>
        </section>

        {selectedDoctor && (
          <div className="guest-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDoctorDetails(); }}>
            <section className="guest-doctor-modal" role="dialog" aria-modal="true" aria-labelledby="guest-doctor-name">
              <button type="button" className="guest-modal-close" onClick={closeDoctorDetails} aria-label="Close doctor profile"><i className="fa-solid fa-xmark" /></button>
              {isDoctorLoading ? <div className="guest-empty-state"><span className="guest-loader" />Loading doctor profile...</div> : (
                <>
                  <div className="guest-profile-heading">
                    <div className="guest-profile-avatar"><i className="fa-solid fa-user-doctor" /></div>
                    <div>
                      <span className="guest-results-kicker">DOCTOR PROFILE</span>
                      <h2 id="guest-doctor-name">{doctorName}</h2>
                      <p>{specialties.join(' · ') || 'Specialist'}{basicInfo.yearsOfExperience ? ` · ${basicInfo.yearsOfExperience} years experience` : ''}</p>
                    </div>
                  </div>
                  <div className="guest-profile-facts">
                    <div><small>Consultation fee</small><strong>{formatFee(basicInfo.consultancyFee ?? selectedDoctor.consultancyFee)}</strong></div>
                    <div><small>Hospital</small><strong>{doctorDetails?.hospitalName || 'Arigen Hospital'}</strong></div>
                    {basicInfo.age && <div><small>Age</small><strong>{basicInfo.age}</strong></div>}
                    {basicInfo.gender && <div><small>Gender</small><strong>{basicInfo.gender}</strong></div>}
                  </div>
                  {basicInfo.profileDescription && <p className="guest-profile-bio">{cleanDescription(basicInfo.profileDescription)}</p>}
                  {detailLists.map(([label, values]) => (
                    <div className="guest-profile-section" key={label}>
                      <h3>{label}</h3>
                      <ul>{values.map((value, index) => <li key={`${label}-${index}`}>{value}</li>)}</ul>
                    </div>
                  ))}
                  <button type="button" className="guest-profile-cta" onClick={() => navigate('/login')}>Sign in to book this doctor <i className="fa-solid fa-arrow-right" /></button>
                </>
              )}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}