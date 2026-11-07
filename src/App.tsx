import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { districtsData } from './data/districts';
import { District, Place, UserProfile, AuthMode } from './types';
import { AuthModal } from './components/AuthModal';
import { AuthPage } from './components/AuthPage';
import trippismLogo from './assets/trippism-logo.png';
import heroVideo from './assets/hero-bg.mp4';

const FALLBACK_DISTRICT_IMG =
  'https://images.unsplash.com/photo-1590050752117-238cb0fb12b1?auto=format&fit=crop&w=800&q=80';
const FALLBACK_PLACE_IMG =
  'https://images.unsplash.com/photo-1596401057633-54a8fe8ef647?auto=format&fit=crop&w=800&q=80';
const FALLBACK_FOOD_IMG =
  'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80';

function getValidImg(url?: string | null, fallback: string = FALLBACK_DISTRICT_IMG): string {
  if (!url || typeof url !== 'string' || !url.trim()) {
    return fallback;
  }
  return url.trim();
}

export default function App() {
  const [showDistricts, setShowDistricts] = useState(false);
  const [selectedDistrict, setSelectedDistrict] = useState<District | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [activeTab, setActiveTab] = useState<'places' | 'foods' | 'info'>('places');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Authentication & User State
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileDropdownRef = React.useRef<HTMLDivElement>(null);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem('trippism_user') || sessionStorage.getItem('trippism_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Initialize browser history state
  useEffect(() => {
    // Set initial home state if not already set
    if (!window.history.state) {
      window.history.replaceState({ view: 'home' }, '', window.location.pathname);
    }

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state;
      if (!state || state.view === 'home') {
        setSelectedPlace(null);
        setSelectedDistrict(null);
        setShowDistricts(false);
        setShowAuth(false);
        document.body.style.overflow = 'auto';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (state.view === 'auth') {
        setSelectedPlace(null);
        setSelectedDistrict(null);
        setShowAuth(true);
        setAuthMode(state.authMode || 'login');
        document.body.style.overflow = 'hidden';
      } else if (state.view === 'districts') {
        setSelectedPlace(null);
        setSelectedDistrict(null);
        setShowAuth(false);
        setShowDistricts(true);
        document.body.style.overflow = 'auto';
      } else if (state.view === 'district') {
        setSelectedPlace(null);
        setShowAuth(false);
        const district = districtsData.find((d) => d.id === state.districtId) || null;
        setSelectedDistrict(district);
        setShowDistricts(true);
        document.body.style.overflow = 'hidden';
      } else if (state.view === 'place') {
        setShowAuth(false);
        const district = districtsData.find((d) => d.id === state.districtId) || null;
        setSelectedDistrict(district);
        if (district) {
          const place = district.places.find((p) => p.name === state.placeName) || null;
          setSelectedPlace(place);
        }
        setShowDistricts(true);
        document.body.style.overflow = 'hidden';
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Handler to reveal districts and navigate
  const handleExploreDistricts = useCallback((e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setShowDistricts(true);
    setShowAuth(false);
    setMobileMenuOpen(false);

    // Push history state if not already in districts or district view
    const currentView = window.history.state?.view;
    if (currentView !== 'districts' && currentView !== 'district' && currentView !== 'place') {
      window.history.pushState({ view: 'districts' }, '', '#districts');
    }

    setTimeout(() => {
      const districtsElem = document.getElementById('districts');
      if (districtsElem) {
        districtsElem.scrollIntoView({ behavior: 'smooth' });
      }
    }, 50);
  }, []);

  // Handler to open district details
  const openDistrictDetail = useCallback((districtId: string) => {
    const district = districtsData.find((d) => d.id === districtId);
    if (!district) return;

    setSelectedDistrict(district);
    setSelectedPlace(null);
    setShowAuth(false);
    setActiveTab('places');
    document.body.style.overflow = 'hidden';

    // Push district state to history
    window.history.pushState(
      { view: 'district', districtId: district.id },
      '',
      `#district-${district.id}`
    );
  }, []);

  // Handler to open place details from a district
  const openPlaceDetail = useCallback((place: Place) => {
    if (!selectedDistrict) return;
    setSelectedPlace(place);
    setShowAuth(false);
    document.body.style.overflow = 'hidden';

    // Push place state to history
    window.history.pushState(
      { view: 'place', districtId: selectedDistrict.id, placeName: place.name },
      '',
      `#place-${encodeURIComponent(place.name)}`
    );
  }, [selectedDistrict]);

  // Handler to open authentication modal/page
  const openAuth = useCallback((mode: AuthMode = 'login') => {
    setAuthMode(mode);
    setShowAuth(true);
    setMobileMenuOpen(false);
    document.body.style.overflow = 'hidden';
    window.history.pushState(
      { view: 'auth', authMode: mode },
      '',
      `#${mode === 'signup' ? 'signup' : 'login'}`
    );
  }, []);

  // Handler to close authentication modal
  const closeAuth = useCallback(() => {
    setShowAuth(false);
    document.body.style.overflow = 'auto';
    if (window.history.state?.view === 'auth') {
      window.history.back();
    }
  }, []);

  // Callback on successful login / sign up: takes user directly to Home page
  const handleAuthSuccess = useCallback((user: UserProfile) => {
    setCurrentUser(user);
    setShowAuth(false);
    setShowDistricts(false);
    setSelectedDistrict(null);
    setSelectedPlace(null);
    document.body.style.overflow = 'auto';

    // Navigate to Home view in browser history & scroll to top
    window.history.pushState({ view: 'home' }, '', window.location.pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    showToast(`Welcome to Trippism, ${user.name}!`);
  }, [showToast]);

  // Check active PHP session on app mount
  useEffect(() => {
    const verifyPhpSession = async () => {
      try {
        const res = await fetch('api/check_session.php', {
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setCurrentUser({
              name: data.user.name || data.user.username || 'Explorer',
              username: data.user.username || data.user.name,
              phone: data.user.phone_number,
              phone_number: data.user.phone_number,
              joinedDate: 'Active Member',
            });
          }
        }
      } catch {
        // Quiet fallback when running outside XAMPP
      }
    };
    verifyPhpSession();
  }, []);

  // Handler to log out (destroys PHP session & clears local state)
  const handleLogout = useCallback(() => {
    // Call PHP logout endpoint to destroy PHP session securely
    try {
      fetch('api/logout.php', {
        method: 'POST',
        credentials: 'include',
      }).catch(() => {});
    } catch {
      // ignore
    }

    localStorage.removeItem('trippism_user');
    sessionStorage.removeItem('trippism_user');
    setCurrentUser(null);
    setMobileMenuOpen(false);
    showToast('You have been signed out.');
  }, [showToast]);

  // Filter districts based on search and category
  const filteredDistricts = useMemo(() => {
    return districtsData.filter((d) => {
      const matchesCategory = categoryFilter === 'all' || d.category.toLowerCase().includes(categoryFilter.toLowerCase());
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        d.name.toLowerCase().includes(query) ||
        d.description.toLowerCase().includes(query) ||
        d.places.some((p) => p.name.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, categoryFilter]);

  // ==========================================================================
  // ACCESS GATE: the opening page is the Sign In / Create Account screen.
  // The Home page (and everything else) only renders once a user is signed in.
  // ==========================================================================
  if (!currentUser) {
    return (
      <>
        <AuthPage onSuccess={handleAuthSuccess} />
        {toastMessage && (
          <div className="trippism-toast" id="trippismToast" role="status">
            <i className="fa-solid fa-circle-check" style={{ color: '#4ADE80' }}></i>
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div>
      {/* ==========================================================================
           NAVIGATION BAR
           ========================================================================== */}
      <nav className={`navbar ${isScrolled ? 'scrolled' : ''}`} id="navbar">
        <div className="container nav-container">
          <a
            href="#home"
            className="logo"
            id="nav-logo"
            onClick={(e) => {
              e.preventDefault();
              setShowAuth(false);
              setSelectedDistrict(null);
              setSelectedPlace(null);
              setShowDistricts(false);
              document.body.style.overflow = 'auto';
              window.history.pushState({ view: 'home' }, '', window.location.pathname);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <img className="logo-img" src={trippismLogo} alt="Trippism - Good vibes. Great places." />
          </a>

          <div
            className="menu-toggle"
            id="menuToggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <i className={`fa-solid ${mobileMenuOpen ? 'fa-xmark' : 'fa-bars'}`}></i>
          </div>

          <ul className={`nav-links ${mobileMenuOpen ? 'active' : ''}`} id="navLinks">
            <li>
              <a
                href="#home"
                className="nav-link active"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowAuth(false);
                  setSelectedDistrict(null);
                  setSelectedPlace(null);
                  setShowDistricts(false);
                  document.body.style.overflow = 'auto';
                  window.history.pushState({ view: 'home' }, '', window.location.pathname);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                Home
              </a>
            </li>
            <li>
              <a
                href="#about"
                className="nav-link"
                onClick={() => setMobileMenuOpen(false)}
              >
                About
              </a>
            </li>
            <li>
              <a
                href="#districts"
                className="nav-link"
                id="nav-explore-districts"
                onClick={handleExploreDistricts}
              >
                Explore Districts
              </a>
            </li>
            <li>
              <a
                href="#contact"
                className="nav-link"
                onClick={() => setMobileMenuOpen(false)}
              >
                Contact
              </a>
            </li>

            {/* Auth Buttons / Circular Profile Icon with Initial */}
            {currentUser ? (
              <li className="nav-user-item">
                <div className="nav-profile-container" ref={profileDropdownRef}>
                  <button
                    type="button"
                    className="nav-profile-circle-btn"
                    id="navUserProfileBtn"
                    onClick={() => setProfileMenuOpen((prev) => !prev)}
                    aria-label={`User profile for ${currentUser.name}`}
                    title={`${currentUser.name} - View profile & options`}
                  >
                    <span className="profile-initial-text">
                      {currentUser.name ? currentUser.name.trim().charAt(0).toUpperCase() : 'U'}
                    </span>
                    <span className="profile-online-indicator" title="Active"></span>
                  </button>

                  {/* Profile Dropdown Menu */}
                  {profileMenuOpen && (
                    <div className="nav-profile-dropdown" id="navProfileDropdown">
                      <div className="dropdown-user-header">
                        <div className="dropdown-avatar-circle">
                          {currentUser.name ? currentUser.name.trim().charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div className="dropdown-user-meta">
                          <h4 className="dropdown-user-name">{currentUser.name}</h4>
                          <p className="dropdown-user-contact">
                            {currentUser.phone || currentUser.email || 'Registered Explorer'}
                          </p>
                          <span className="dropdown-verified-badge">
                            <i className="fa-solid fa-circle-check"></i> Verified Pass
                          </span>
                        </div>
                      </div>

                      <ul className="dropdown-action-list">
                        <li>
                          <button
                            type="button"
                            className="dropdown-action-btn"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              handleExploreDistricts();
                            }}
                          >
                            <i className="fa-solid fa-compass" style={{ color: 'var(--deep-blue)' }}></i>
                            <span>Explore Districts</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            className="dropdown-action-btn logout-action"
                            id="dropdownLogoutBtn"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              handleLogout();
                            }}
                          >
                            <i className="fa-solid fa-arrow-right-from-bracket"></i>
                            <span>Sign Out</span>
                          </button>
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              </li>
            ) : (
              <li>
                <button
                  className="nav-auth-btn"
                  id="navSignInBtn"
                  onClick={() => openAuth('login')}
                >
                  <i className="fa-solid fa-arrow-right-to-bracket"></i> Sign In
                </button>
              </li>
            )}
          </ul>
        </div>
      </nav>

      {/* ==========================================================================
           HERO SECTION
           ========================================================================== */}
      <section className="hero" id="home">
        <video
          className="hero-video"
          src={heroVideo}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        />
        <div className="hero-overlay" aria-hidden="true"></div>
        <div className="floating-icon float-1">
          <i className="fa-solid fa-umbrella-beach"></i>
        </div>
        <div className="floating-icon float-2">
          <i className="fa-solid fa-gopuram"></i>
        </div>
        <div className="floating-icon float-3">
          <i className="fa-solid fa-mountain"></i>
        </div>
        <div className="floating-icon float-4">
          <i className="fa-solid fa-ship"></i>
        </div>

        <div className="container hero-content">
          <div className="badge badge-primary">
            <i className="fa-solid fa-location-dot"></i> Official AP Tourism Guide
          </div>

          <h1 className="hero-title">
            Explore the Beauty of <span>Andhra Pradesh</span>
          </h1>

          <p className="hero-sub">
            Discover famous tourist destinations, iconic landmarks, delicious local cuisine, and unforgettable travel experiences across every district.
          </p>

          <div className="hero-buttons">
            <a
              href="#districts"
              className="btn btn-primary"
              id="hero-explore-districts-btn"
              onClick={handleExploreDistricts}
            >
              <i className="fa-solid fa-compass"></i> Explore Districts
            </a>
            <a href="#about" className="btn btn-secondary">
              <i className="fa-solid fa-circle-info"></i> Learn More
            </a>
          </div>

          {/* Stats / Ticker Bar */}
          <div className="hero-stats-bar">
            <div className="stat-item">
              <h3>28</h3>
              <p>Districts</p>
            </div>
            <div className="stat-item">
              <h3>974 km</h3>
              <p>Coastline</p>
            </div>
            <div className="stat-item">
              <h3>500+</h3>
              <p>Attractions</p>
            </div>
            <div className="stat-item">
              <h3>1000+</h3>
              <p>Years History</p>
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
           ABOUT SECTION
           ========================================================================== */}
      <section className="about-section section-padding" id="about">
        <div className="container">
          <div className="about-card">
            <div className="about-text">
              <span className="badge badge-orange">
                <i className="fa-solid fa-heart"></i> Smart Travel Companion
              </span>
              <h2>About Trippism</h2>
              <p>
                Trippism is a smart travel guide designed to help tourists discover the best places in Andhra Pradesh. It provides detailed information about every district, including famous tourist attractions, local culture, traditional cuisine, and nearby locations.
              </p>

              <div className="about-features">
                <div className="feature-chip">
                  <i className="fa-solid fa-map-location-dot"></i>
                  <span>Live Navigation</span>
                </div>
                <div className="feature-chip">
                  <i className="fa-solid fa-utensils"></i>
                  <span>Authentic Cuisine</span>
                </div>
                <div className="feature-chip">
                  <i className="fa-solid fa-camera"></i>
                  <span>Scenic Spotlights</span>
                </div>
                <div className="feature-chip">
                  <i className="fa-solid fa-calendar-day"></i>
                  <span>Cultural Festivals</span>
                </div>
              </div>

              <a
                href="#districts"
                className="btn btn-orange"
                id="about-explore-districts-btn"
                onClick={handleExploreDistricts}
              >
                <i className="fa-solid fa-paper-plane"></i> Explore Andhra Pradesh
              </a>
            </div>

            <div className="about-image-wrapper">
              <img
                src="https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1000&q=80"
                alt="Andhra Pradesh Culture & Heritage"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ==========================================================================
           DISTRICTS GRID SECTION (Hidden by default until "Explore Districts" is clicked)
           ========================================================================== */}
      {showDistricts && (
        <section className="districts-section section-padding" id="districts">
          <div className="container">
            <div className="section-header">
              <span className="badge badge-primary">
                <i className="fa-solid fa-grid-2"></i> Destinations
              </span>
              <h2 className="section-title">Explore Districts of Andhra Pradesh</h2>
              <p className="section-subtitle">
                Select a district to unveil top tourist places, mouth-watering local food, and precise travel routes.
              </p>
            </div>

            {/* Filter and Search */}
            <div className="filter-bar">
              <div className="search-box">
                <i className="fa-solid fa-magnifying-glass"></i>
                <input
                  type="text"
                  id="districtSearch"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by district name or place..."
                />
              </div>

              <div className="filter-tabs">
                {[
                  { id: 'all', label: 'All Districts' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    className={`filter-btn ${categoryFilter === tab.id ? 'active' : ''}`}
                    onClick={() => setCategoryFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic Districts Grid */}
            <div className="districts-grid" id="districtsGrid">
              {filteredDistricts.length === 0 ? (
                <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px 20px' }}>
                  <i
                    className="fa-solid fa-compass-drafting"
                    style={{ fontSize: '3rem', color: 'var(--text-muted)', marginBottom: '16px' }}
                  ></i>
                  <h3>No districts found matching your criteria</h3>
                  <p style={{ color: 'var(--text-muted)' }}>
                    Try searching for another place or clearing your search filters.
                  </p>
                </div>
              ) : (
                filteredDistricts.map((district) => (
                  <div
                    key={district.id}
                    className="district-card"
                    id={`district-card-${district.id}`}
                    onClick={() => openDistrictDetail(district.id)}
                  >
                    <div
                      className="card-image-wrapper"
                      id={`district-img-wrapper-${district.id}`}
                      onClick={() => openDistrictDetail(district.id)}
                    >
                      <img
                        src={getValidImg(district.image, FALLBACK_DISTRICT_IMG)}
                        alt={district.name}
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = FALLBACK_DISTRICT_IMG;
                        }}
                      />
                      <span className="card-tag">{district.tag}</span>
                    </div>
                    <div className="card-content">
                      <h3 className="district-title">{district.name}</h3>
                      <p className="district-desc">{district.description}</p>
                      <div className="card-footer">
                        <span className="places-count">
                          <i className="fa-solid fa-map-pin"></i> {district.places?.length || 0} Key Attractions
                        </span>
                        <button
                          className="btn btn-primary"
                          style={{ padding: '8px 18px', fontSize: '0.88rem' }}
                          id={`district-explore-btn-${district.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openDistrictDetail(district.id);
                          }}
                        >
                          Explore <i className="fa-solid fa-arrow-right"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* ==========================================================================
           DISTRICT DETAIL MODAL (SPA OVERLAY)
           Exit handled via phone/browser Back button, no X/cross button needed
           ========================================================================== */}
      <div
        className={`detail-modal ${selectedDistrict ? 'active' : ''}`}
        id="detailModal"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            window.history.back();
          }
        }}
      >
        {selectedDistrict && (
          <div className="modal-container">
            {/* Hero Banner */}
            <div
              className="detail-hero"
              id="modalHero"
              style={{
                backgroundImage: `url('${getValidImg(
                  selectedDistrict.heroImage || selectedDistrict.image,
                  FALLBACK_DISTRICT_IMG
                )}')`,
              }}
            >
              <div className="detail-hero-content">
                <h2 className="detail-title" id="modalDistrictName">
                  {selectedDistrict.name}
                </h2>
                <p className="detail-tagline" id="modalTagline">
                  {selectedDistrict.tagline}
                </p>
              </div>
            </div>

            {/* Modal Body Content */}
            <div className="detail-body">
              <p
                id="modalIntro"
                style={{
                  color: 'var(--text-muted)',
                  fontSize: '1.05rem',
                  marginBottom: '28px',
                  lineHeight: '1.7',
                }}
              >
                {selectedDistrict.intro}
              </p>

              {/* Navigation Tabs inside Modal */}
              <div className="modal-tabs">
                <button
                  className={`modal-tab-btn ${activeTab === 'places' ? 'active' : ''}`}
                  onClick={() => setActiveTab('places')}
                >
                  <i className="fa-solid fa-landmark"></i> Famous Places
                </button>
                <button
                  className={`modal-tab-btn ${activeTab === 'foods' ? 'active' : ''}`}
                  onClick={() => setActiveTab('foods')}
                >
                  <i className="fa-solid fa-bowl-food"></i> Famous Foods
                </button>
                <button
                  className={`modal-tab-btn ${activeTab === 'info' ? 'active' : ''}`}
                  onClick={() => setActiveTab('info')}
                >
                  <i className="fa-solid fa-circle-info"></i> Travel Info
                </button>
              </div>

              {/* Tab 1: Famous Tourist Places */}
              {activeTab === 'places' && (
                <div className="tab-pane active" id="pane-places">
                  <div className="places-grid" id="modalPlacesGrid">
                    {selectedDistrict.places?.map((place, index) => {
                      return (
                        <div
                          key={index}
                          className="place-card"
                          id={`place-card-${index}`}
                          onClick={() => openPlaceDetail(place)}
                        >
                          <img
                            src={getValidImg(place.image, FALLBACK_PLACE_IMG)}
                            alt={place.name}
                            className="place-img"
                            loading="lazy"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = FALLBACK_PLACE_IMG;
                            }}
                          />
                          <div className="place-info">
                            <h4 className="place-name">{place.name}</h4>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 2: Famous Foods */}
              {activeTab === 'foods' && (
                <div className="tab-pane active" id="pane-foods">
                  <div className="foods-grid" id="modalFoodsGrid">
                    {selectedDistrict.foods?.map((food, index) => (
                      <div key={index} className="food-card">
                        <img
                          src={getValidImg(food.image, FALLBACK_FOOD_IMG)}
                          alt={food.name}
                          className="food-img"
                          loading="lazy"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = FALLBACK_FOOD_IMG;
                          }}
                        />
                        <div className="food-details">
                          <h4>{food.name}</h4>
                          <p>{food.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 3: Travel Info */}
              {activeTab === 'info' && (
                <div className="tab-pane active" id="pane-info">
                  <div className="info-grid" id="modalInfoGrid">
                    <div className="info-box">
                      <h4>
                        <i className="fa-solid fa-masks-theater"></i> Festivals & Culture
                      </h4>
                      <p>
                        <strong>Major Festivals:</strong> {selectedDistrict.info.festivals}
                      </p>
                      <p style={{ marginTop: '8px' }}>
                        <strong>Cultural Notes:</strong> {selectedDistrict.info.culture}
                      </p>
                    </div>
                    <div className="info-box">
                      <h4>
                        <i className="fa-solid fa-bag-shopping"></i> Shopping & Souvenirs
                      </h4>
                      <p>{selectedDistrict.info.shopping}</p>
                    </div>
                    <div className="info-box">
                      <h4>
                        <i className="fa-solid fa-cloud-sun"></i> Best Season to Visit
                      </h4>
                      <p>{selectedDistrict.info.season}</p>
                    </div>
                    <div className="info-box">
                      <h4>
                        <i className="fa-solid fa-route"></i> Travel Connections
                      </h4>
                      <p>
                        Well-connected via Andhra Pradesh State Road Transport (APSRTC) buses, major Indian Railway junctions, and regional transit hubs.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ==========================================================================
           PLACE DETAIL MODAL (Dedicated Place View)
           Exit handled seamlessly via phone/browser Back button - no X button
           ========================================================================== */}
      {selectedPlace && selectedDistrict && (
        <div
          className="detail-modal active"
          id="placeDetailModal"
          style={{ zIndex: 3000 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              window.history.back();
            }
          }}
        >
          <div className="modal-container">
            <div
              className="detail-hero"
              style={{
                backgroundImage: `url('${getValidImg(
                  selectedPlace.image,
                  FALLBACK_PLACE_IMG
                )}')`,
              }}
            >
              <div className="detail-hero-content">
                <h2 className="detail-title">{selectedPlace.name}</h2>
                <p className="detail-tagline">
                  <i className="fa-solid fa-location-dot"></i> {selectedDistrict.name} District
                </p>
              </div>
            </div>

            <div className="detail-body">
              <h3 style={{ fontSize: '1.4rem', color: 'var(--navy-dark)', marginBottom: '14px' }}>
                Historical & Travel Overview
              </h3>
              <p
                style={{
                  color: 'var(--text-main)',
                  fontSize: '1.02rem',
                  lineHeight: '1.7',
                  marginBottom: '24px',
                }}
              >
                {selectedPlace.history}
              </p>

              <div className="place-meta" style={{ marginBottom: '24px', padding: '18px' }}>
                <div className="meta-item">
                  <i className="fa-regular fa-calendar"></i>
                  <span>
                    <strong>Best Time:</strong> {selectedPlace.bestTime || selectedPlace.BestTime || 'Oct - Mar'}
                  </span>
                </div>
                <div className="meta-item">
                  <i className="fa-solid fa-ticket"></i>
                  <span>
                    <strong>Entry Fee:</strong> {selectedPlace.fee}
                  </span>
                </div>
                <div className="meta-item" style={{ gridColumn: 'span 2' }}>
                  <i className="fa-regular fa-clock"></i>
                  <span>
                    <strong>Timings:</strong> {selectedPlace.timings || selectedPlace.timing || 'Standard Visiting Hours'}
                  </span>
                </div>
              </div>

              {selectedPlace.tips && (
                <div
                  style={{
                    background: 'var(--sky-blue-light)',
                    padding: '16px 20px',
                    borderRadius: 'var(--radius-md)',
                    color: 'var(--deep-blue)',
                    marginBottom: '28px',
                  }}
                >
                  <i className="fa-solid fa-lightbulb" style={{ marginRight: '8px' }}></i>
                  <strong>Traveler Tip:</strong> {selectedPlace.tips}
                </div>
              )}

              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  selectedPlace.name + ', ' + selectedDistrict.name + ', Andhra Pradesh'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="maps-btn"
                style={{ maxWidth: '320px', padding: '12px 24px' }}
              >
                <i className="fa-solid fa-location-arrow"></i> Open in Google Maps
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================================================
           FOOTER & CONTACT SECTION
           ========================================================================== */}
      <footer className="footer" id="contact">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-about">
              <a
                href="#home"
                className="logo"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <img className="logo-img logo-img-footer" src={trippismLogo} alt="Trippism - Good vibes. Great places." />
              </a>
              <p>
                Your ultimate companion for exploring Andhra Pradesh. Plan your routes, discover vibrant heritage, and savor real Andhra flavors.
              </p>
              <div className="social-icons">
                <a href="#home" className="social-icon" aria-label="Facebook">
                  <i className="fa-brands fa-facebook-f"></i>
                </a>
                <a href="#home" className="social-icon" aria-label="Twitter">
                  <i className="fa-brands fa-twitter"></i>
                </a>
                <a href="#home" className="social-icon" aria-label="Instagram">
                  <i className="fa-brands fa-instagram"></i>
                </a>
                <a href="#home" className="social-icon" aria-label="YouTube">
                  <i className="fa-brands fa-youtube"></i>
                </a>
              </div>
            </div>

            <div>
              <h4 className="footer-title">Quick Links</h4>
              <ul className="footer-links">
                <li>
                  <a
                    href="#home"
                    onClick={(e) => {
                      e.preventDefault();
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Home
                  </a>
                </li>
                <li>
                  <a href="#about">About Trippism</a>
                </li>
                <li>
                  <button onClick={handleExploreDistricts}>Explore Districts</button>
                </li>
                <li>
                  {currentUser ? (
                    <button onClick={handleLogout} id="footerLogoutBtn">
                      Sign Out ({currentUser.name})
                    </button>
                  ) : (
                    <button onClick={() => openAuth('login')} id="footerLoginBtn">
                      Login / Sign Up
                    </button>
                  )}
                </li>
                <li>
                  <a href="#contact">Contact Support</a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="footer-title">Top Regions</h4>
              <ul className="footer-links">
                <li>
                  <button onClick={() => openDistrictDetail('visakhapatnam')}>Visakhapatnam</button>
                </li>
                <li>
                  <button onClick={() => openDistrictDetail('tirupati')}>Tirupati</button>
                </li>
                <li>
                  <button onClick={() => openDistrictDetail('araku')}>Araku Valley</button>
                </li>
                <li>
                  <button onClick={() => openDistrictDetail('Guntur')}>Guntur</button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="footer-title">Contact Support</h4>
              <ul className="footer-links">
                <li>
                  <i className="fa-solid fa-envelope" style={{ marginRight: '8px' }}></i>{' '}
                  info@trippism.ap.gov.in
                </li>
                <li>
                  <i className="fa-solid fa-phone" style={{ marginRight: '8px' }}></i> +91
                  1800-425-4545
                </li>
                <li>
                  <i className="fa-solid fa-location-dot" style={{ marginRight: '8px' }}></i>{' '}
                  Tourism Tower, Vijayawada, AP
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <p>&copy; 2026 Trippism. All Rights Reserved.</p>
            <p>
              Made with <i className="fa-solid fa-heart heart"></i> for Travelers
            </p>
          </div>
        </div>
      </footer>

      {/* ==========================================================================
           AUTHENTICATION MODAL (LOGIN / SIGN UP / FORGOT PASSWORD)
           Matches overall Trippism design, responsive, back-button enabled
           ========================================================================== */}
      <AuthModal
        isOpen={showAuth}
        initialMode={authMode}
        onClose={closeAuth}
        onSuccess={handleAuthSuccess}
      />

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="trippism-toast" id="trippismToast" role="status">
          <i className="fa-solid fa-circle-check" style={{ color: '#4ADE80' }}></i>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
