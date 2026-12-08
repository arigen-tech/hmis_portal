import React, { useEffect, useMemo, useState } from 'react';

const getTestId = (test) => test.selectionKey;

export default function DiagnosticTestSelector({
  mode,
  tests,
  selectedTestIds,
  totalPrice,
  isLoading,
  loadError,
  onRetry,
  onToggleTest,
  onContinue
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('All Tests');
  const [activeCategory, setActiveCategory] = useState('All');
  const isRadiology = mode === 'radiology';
  const tabs = isRadiology ? ['All Tests'] : ['All Tests', 'Popular Packages', 'Health Checkups'];

  useEffect(() => {
    setSearchQuery('');
    setActiveTab('All Tests');
    setActiveCategory('All');
  }, [mode]);

  const categories = useMemo(
    () => ['All', ...new Set(tests.map(test => test.category || 'Others'))],
    [tests]
  );
  const filteredTests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tests.filter(test => {
      if (activeTab === 'All Tests' && test.tab !== 'All Tests') return false;
      if (activeTab !== 'All Tests' && test.tab !== activeTab) return false;
      if (activeCategory !== 'All' && test.category !== activeCategory) return false;
      return !query ||
        test.name.toLowerCase().includes(query) ||
        test.category.toLowerCase().includes(query);
    });
  }, [activeCategory, activeTab, searchQuery, tests]);

  const toggleVisibleTests = (checked) => {
    filteredTests.forEach(test => {
      const selected = selectedTestIds.some(id => String(id) === String(getTestId(test)));
      if (checked && !selected) onToggleTest(getTestId(test));
      if (!checked && selected) onToggleTest(getTestId(test));
    });
  };
  const allFilteredSelected = filteredTests.length > 0 && filteredTests.every(test =>
    selectedTestIds.some(id => String(id) === String(getTestId(test)))
  );

  return (
    <div className="card border border-light-subtle shadow-sm rounded-3 bg-white p-4">
      <div className="mb-3">
        <h5 className="fw-bold text-dark mb-1">Book {isRadiology ? 'Radiology' : 'Lab'} Test</h5>
        <p className="text-secondary small mb-0">
          Search and select {isRadiology ? 'imaging tests' : 'tests or packages'}.
        </p>
      </div>

      <div className="mb-3">
        <div className="input-group">
          <span className="input-group-text bg-white border-end-0 text-muted">
            <i className="fa-solid fa-magnifying-glass" />
          </span>
          <input
            type="search"
            className="form-control border-start-0 ps-1"
            placeholder={isRadiology
              ? 'Search for tests (e.g. X-Ray, MRI, CT scan...)'
              : 'Search for tests (e.g. CBC, Thyroid, Sugar, LFT...)'}
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            style={{ fontSize: '0.92rem' }}
          />
          {searchQuery && (
            <button
              className="btn btn-outline-light border border-start-0 text-muted"
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          )}
        </div>
      </div>

      <div className="d-flex gap-2 border-bottom border-light-subtle pb-2 mb-4">
        {tabs.map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setActiveCategory('All');
            }}
            className={`btn py-1 px-3 rounded-2 fw-semibold ${
              activeTab === tab
                ? 'btn-primary text-white shadow-sm'
                : 'btn-light text-secondary border-0 bg-transparent'
            }`}
            style={{ fontSize: '0.88rem' }}
          >
            {tab}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-center py-5">
          <span className="spinner-border spinner-border-sm text-primary me-2" role="status" />
          Loading {isRadiology ? 'radiology' : 'lab'} tests...
        </div>
      ) : loadError ? (
        <div className="text-center py-5">
          <p className="text-danger">{loadError}</p>
          <button type="button" className="btn btn-outline-primary" onClick={onRetry}>Retry</button>
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-md-4 col-lg-3">
            <h6 className="fw-bold text-dark mb-2 px-2" style={{ fontSize: '0.9rem' }}>Categories</h6>
            <div className="d-flex flex-column gap-1">
              {categories.map(category => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`btn text-start py-2 px-3 rounded-2 fw-medium border-0 ${
                    activeCategory === category ? 'text-primary fw-bold bg-transparent' : 'text-secondary bg-transparent'
                  }`}
                  style={{ fontSize: '0.86rem' }}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
          <div className="col-12 col-md-8 col-lg-9">
            <div className="border border-light-subtle rounded-3 overflow-hidden mb-3">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light text-secondary small">
                    <tr>
                      <th className="ps-3" style={{ width: '45px' }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={allFilteredSelected}
                          onChange={event => toggleVisibleTests(event.target.checked)}
                          aria-label="Select all displayed tests"
                        />
                      </th>
                      <th>{isRadiology ? 'Procedure / Test' : 'Test Name'}</th>
                      <th className="text-end pe-4">Price (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTests.length === 0 ? (
                      <tr>
                        <td colSpan="3" className="text-center py-5 text-muted">
                          No tests match your filter or search criteria.
                        </td>
                      </tr>
                    ) : filteredTests.map(test => {
                      const checked = selectedTestIds.some(id => String(id) === String(getTestId(test)));
                      return (
                        <tr
                          key={`${test.type}-${getTestId(test)}`}
                          onClick={() => onToggleTest(getTestId(test))}
                          style={{ cursor: 'pointer' }}
                          className={checked ? 'table-primary table-opacity-10' : ''}
                        >
                          <td className="ps-3" onClick={event => event.stopPropagation()}>
                            <input
                              type="checkbox"
                              className="form-check-input"
                              checked={checked}
                              onChange={() => onToggleTest(getTestId(test))}
                              aria-label={`Select ${test.name}`}
                            />
                          </td>
                          <td>
                            <div className="fw-semibold text-dark" style={{ fontSize: '0.9rem' }}>{test.name}</div>
                            <div className="text-muted small" style={{ fontSize: '0.78rem' }}>{test.description || test.category}</div>
                          </td>
                          <td className="text-end fw-bold text-dark pe-4" style={{ fontSize: '0.92rem' }}>
                            {(Number(test.price) || 0).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="p-3 bg-light rounded-3 border border-light-subtle d-flex flex-column gap-3">
              <div className="d-flex justify-content-between align-items-center">
                <span className="fw-bold text-dark" style={{ fontSize: '1rem' }}>
                  Total ({selectedTestIds.length} tests) · ₹{totalPrice.toLocaleString()}
                </span>
                <button
                  type="button"
                  disabled={!selectedTestIds.length}
                  onClick={onContinue}
                  className="btn btn-primary px-4 fw-semibold shadow-sm"
                  style={{ fontSize: '0.98rem' }}
                >
                  Continue &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
