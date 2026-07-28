document.addEventListener('DOMContentLoaded', () => {
    const welcomeMessage = document.getElementById('welcome-message');
    const logoutBtn = document.getElementById('logout-btn');
    const mainOfficersGrid = document.getElementById('main-officers-grid');
    const juniorOfficersGrid = document.getElementById('junior-officers-grid');
    const facultyRosterGrid = document.getElementById('faculty-roster-grid');
    const userRole = sessionStorage.getItem('userRole') || 'student';


    // --- Student Fee Management Elements ---
    const studentFeeSummaryCards = document.getElementById('student-fee-summary-cards');
    const studentPaymentHistoryBody = document.getElementById('student-payment-history-body');
    const studentAnnouncementsList = document.getElementById('student-announcements-list');
    const studentEventsList = document.getElementById('student-events-list');

    // --- SPA-like Navigation ---
    const navItems = document.querySelectorAll('.sidebar-nav .nav-item'); // Select all direct div children of main-content
    const contentViews = document.querySelectorAll('.content-view');
    const pageTitle = document.querySelector('.page-title');

    // --- Hamburger Menu Logic ---
    const hamburgerMenu = document.getElementById('hamburger-menu');
    const sidebar = document.querySelector('.sidebar');
    if (hamburgerMenu && sidebar) {
        hamburgerMenu.addEventListener('click', () => {
            sidebar.classList.toggle('open');
        });
    }


    let userEmail = sessionStorage.getItem('userEmail');
    let userFirstName = sessionStorage.getItem('userFirstName');

    if (userFirstName) {
        welcomeMessage.textContent = `Welcome, ${userFirstName}!`;
    } else {
        // Fallback if session storage is empty, redirect to login
        window.location.href = 'index.html';
        return;
    }

    // Teacher accounts share the public dashboard but never see student fee controls.
    if (userRole === 'teacher') {
        const feeNav = document.querySelector('[data-target="fee-management-view"]');
        const feeView = document.getElementById('fee-management-view');
        if (feeNav) feeNav.style.display = 'none';
        if (feeView) feeView.remove();
        document.querySelectorAll('[data-target="fee-management-view"]').forEach(link => link.style.display = 'none');
    }

    // --- Navigation Logic ---
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();

            // Remove 'active' from all nav items and content views
            navItems.forEach(nav => nav.classList.remove('active'));
            contentViews.forEach(view => view.classList.remove('active'));

            // Add 'active' to the clicked nav item
            item.classList.add('active');

            // Determine target view based on data-target or default to dashboard
            const targetId = item.dataset.target || 'dashboard-view'; // Default to dashboard-view
            const targetView = document.getElementById(targetId);

            if (targetView) {
                targetView.classList.add('active');
                pageTitle.textContent = item.querySelector('span').textContent; // Update page title

                // Load specific data for the view
                if (targetId === 'fee-management-view') {
                    loadStudentFeeData();
                } else if (targetId === 'announcements-view') {
                    loadStudentAnnouncements();
                } else if (targetId === 'events-view') {
                    loadStudentEvents();
                }
                // Add other view-specific loading functions here if needed
            }

            // Close the sidebar on mobile after a navigation item is clicked
            if (sidebar.classList.contains('open')) {
                sidebar.classList.remove('open');
            }
        });
    });

    // --- Officer Data Loading ---
    async function loadOfficers() {
        if (!mainOfficersGrid || !juniorOfficersGrid) return;

        mainOfficersGrid.innerHTML = '<p>Loading officers...</p>';
        juniorOfficersGrid.innerHTML = '<p>Loading officers...</p>';

        try {
            // Fetch only from the council endpoint, which contains only student officers
            const response = await fetch('/api/council');
            if (!response.ok) throw new Error('Failed to fetch student council members.');
            const councilMembers = await response.json();

            // Clear all grids before populating
            mainOfficersGrid.innerHTML = '';
            juniorOfficersGrid.innerHTML = '';

            councilMembers.forEach(officer => {
                const isJunior = officer.position.toUpperCase().startsWith('JUNIOR');
                const officerCard = document.createElement('div');
                officerCard.className = 'officer-card';
                officerCard.innerHTML = `
                    <p class="officer-position">${officer.position}</p>
                    <img src="${officer.photo}" alt="${officer.name}" class="officer-card-photo">
                    <div class="officer-card-details">
                        <h3>${officer.name}</h3>
                        ${officer.course ? `<p class="officer-course">${officer.course}</p>` : ''}
                        ${officer.email ? `<p class="officer-email" style="font-size: 13px; color: var(--color-text-subtle); margin-top: 5px; word-break: break-all;"><i class="fa-regular fa-envelope"></i> ${officer.email}</p>` : ''}
                    </div>`;

                if (isJunior) {
                    juniorOfficersGrid.appendChild(officerCard);
                } else {
                    mainOfficersGrid.appendChild(officerCard);
                }
            });
        } catch (error) {
            console.error('Error loading officers:', error);
            mainOfficersGrid.innerHTML = `<p style="color: #dc2626;">Error loading officers: ${error.message}</p>`;
            juniorOfficersGrid.innerHTML = `<p style="color: #dc2626;">Error loading junior officers: ${error.message}</p>`;
        }
    }

    // Function to load faculty members into the new roster table
    async function loadFacultyRoster() {
        if (!facultyRosterGrid) return;

        facultyRosterGrid.innerHTML = '<p style="text-align: center; color: var(--color-text-subtle);">Loading faculty...</p>';

        try {
            const response = await fetch('/api/faculty-for-dashboard');
            if (!response.ok) throw new Error('Failed to fetch faculty members.');
            
            const faculty = await response.json();
            facultyRosterGrid.innerHTML = '';

            if (faculty.length === 0) {
                facultyRosterGrid.innerHTML = '<p style="text-align: center; color: var(--color-text-subtle);">No faculty members to display.</p>';
                return;
            }

            faculty.forEach(member => {
                const item = document.createElement('div');
                item.className = 'faculty-list-item';
                item.innerHTML = `
                    <img src="${member.photo || 'SCITECH LOGO.png'}" alt="${member.name}" class="faculty-avatar">
                    <div class="faculty-info">
                        <div class="faculty-main-details">
                            <h3 class="faculty-name">${member.name}</h3>
                            <span class="faculty-position">${member.position}</span>
                        </div>
                        <div class="faculty-meta-details">
                            ${member.department ? `<span class="faculty-department"><i class="fa-solid fa-building-columns"></i> ${member.department}</span>` : ''}
                            ${member.email ? `<a href="mailto:${member.email}" class="faculty-email"><i class="fa-solid fa-envelope"></i> ${member.email}</a>` : ''}
                        </div>
                    </div>
                `;
                facultyRosterGrid.appendChild(item);
            });

        } catch (error) {
            console.error('Error loading faculty roster:', error);
            facultyRosterGrid.innerHTML = `<p style="color: #ef4444; text-align: center;">Error: ${error.message}</p>`;
        }
    }


    // --- Student Fee Data Loading ---
    async function loadStudentFeeData() {
        if (!userEmail) {
            studentFeeSummaryCards.innerHTML = `<p style="color: #dc2626;">User email not found. Please log in again.</p>`;
            studentPaymentHistoryBody.innerHTML = `<tr><td colspan="5" style="color: #dc2626;">User email not found.</td></tr>`;
            return;
        }

        studentFeeSummaryCards.innerHTML = `<div class="stat-card"><h4>Loading...</h4></div>`;
        studentPaymentHistoryBody.innerHTML = `<tr><td colspan="5" style="text-align: center;">Loading payment history...</td></tr>`;

        try {
            const response = await fetch(`/api/fees/history/${userEmail}`); // No academicYear parameter
            if (!response.ok) throw new Error('Failed to fetch fee data.');
            const data = await response.json();
            const { paymentHistory, feeStatus } = data;

            // Defensive check: Ensure paymentHistory is an array
            if (!Array.isArray(paymentHistory)) {
                console.error('Expected paymentHistory to be an array, but received:', paymentHistory);
                studentPaymentHistoryBody.innerHTML = `<tr><td colspan="5" style="color: #dc2626;">Error: Invalid payment history data received.</td></tr>`;
                return;
            }

            // Render Summary Cards
            studentFeeSummaryCards.innerHTML = `
                <div class="stat-card"><h4>Total Paid</h4><p>₱${feeStatus.totalPaid.toLocaleString()}</p></div>
                <div class="stat-card"><h4>Expected Fee</h4><p>₱${feeStatus.expectedFee.toLocaleString()}</p></div>
                <div class="stat-card"><h4>1st Semester</h4><p><span class="status ${feeStatus['1stSemesterStatus'].toLowerCase().replace(' ', '-')}">${feeStatus['1stSemesterStatus']}</span></p></div>
                <div class="stat-card"><h4>2nd Semester</h4><p><span class="status ${feeStatus['2ndSemesterStatus'].toLowerCase().replace(' ', '-')}">${feeStatus['2ndSemesterStatus']}</span></p></div>
                <div class="stat-card"><h4>Summer Semester</h4><p><span class="status ${feeStatus['SummerSemesterStatus'].toLowerCase().replace(' ', '-')}">${feeStatus['SummerSemesterStatus']}</span></p></div>
            `;

            // Render Payment History
            studentPaymentHistoryBody.innerHTML = '';
            if (paymentHistory.length === 0) {
                studentPaymentHistoryBody.innerHTML = `<tr><td colspan="6" style="text-align: center;">No payment history found.</td></tr>`;
            } else {
                paymentHistory.forEach(payment => {
                    const row = document.createElement('tr');
                    const paymentDate = new Date(payment.entryDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
                    const receiptBtn = payment.receiptImage
                        ? `<button class="view-receipt-btn" data-src="${payment.receiptImage}" style="background:var(--color-primary);color:white;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;">View</button>`
                        : `<span style="color:var(--color-text-subtle);font-size:12px;">N/A</span>`;
                    const status = payment.status || 'Paid';
                    row.innerHTML = `
                        <td data-label="Date">${paymentDate}</td>
                        <td data-label="Amount">₱${payment.amount.toLocaleString()}</td>
                        <td data-label="Receipt #">${payment.receiptNumber}</td>
                        <td data-label="Semester">${payment.semester}</td>
                        <td data-label="Status"><span class="status ${status.toLowerCase()}">${status}</span></td>
                    `;
                    studentPaymentHistoryBody.appendChild(row);
                });
            }
        } catch (error) {
            console.error('Error loading student fee data:', error);
            studentFeeSummaryCards.innerHTML = `<p style="color: #dc2626;">Error loading fee summary: ${error.message}</p>`;
            studentPaymentHistoryBody.innerHTML = `<tr><td colspan="5" style="color: #dc2626;">Error loading payment history: ${error.message}</td></tr>`;
        }
    }

    // --- Student Announcements Loading ---
    async function loadStudentAnnouncements() {
        studentAnnouncementsList.innerHTML = '<p style="text-align: center;">Loading announcements...</p>';
        try {
            const response = await fetch('/api/announcements?eventType=general');
            if (!response.ok) throw new Error('Failed to fetch announcements.');
            const announcements = await response.json();

            studentAnnouncementsList.innerHTML = '';
            if (announcements.length === 0) {
                studentAnnouncementsList.innerHTML = '<p style="text-align: center;">No general announcements have been posted yet.</p>';
                return;
            }

            announcements.forEach(ann => {
                const card = document.createElement('div');
                card.className = 'announcement-card';

                const postDate = new Date(ann.createdAt).toLocaleString('en-US', {
                    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
                });

                const imagesHTML = (ann.images || []).map(img => `<img src="${img}" alt="Announcement Image" class="announcement-card-image">`).join('');

                // Create a details section if it's an event with a date
                let eventDetailsHTML = '';
                if (ann.eventType === 'event' && ann.eventDate) {
                    const eventDate = new Date(ann.eventDate.replace(/-/g, '/')).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                    const eventTime = ann.eventTime ? new Date(`1970-01-01T${ann.eventTime}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : 'N/A';
                    eventDetailsHTML = `
                        <div class="announcement-event-details">
                            <p><i class="fa-solid fa-calendar-alt"></i> <b>When:</b> ${eventDate} at ${eventTime}</p>
                            <p><i class="fa-solid fa-map-marker-alt"></i> <b>Where:</b> ${ann.eventVenue || 'N/A'}</p>
                        </div>
                    `;
                }

                card.innerHTML = `
                    ${ann.images && ann.images.length > 0 ? `<div class="announcement-card-images-container">${imagesHTML}</div>` : ''}
                    <div class="announcement-card-body">
                        <div class="announcement-card-header">
                            <h3>${ann.title}</h3>
                        </div>
                        ${eventDetailsHTML}
                        <div class="announcement-card-content">
                            ${ann.content}
                        </div>
                        <div class="announcement-card-footer">
                            Posted on: ${postDate}
                        </div>
                    </div>
                `;
                studentAnnouncementsList.appendChild(card);
            });
        } catch (error) {
            console.error('Error loading announcements:', error);
            studentAnnouncementsList.innerHTML = `<p style="color: #dc2626; text-align: center;">Error loading announcements: ${error.message}</p>`;
        }
    }

    // --- Student Events Loading ---
    async function loadStudentEvents() {
        studentEventsList.innerHTML = '<p style="text-align: center;">Loading events...</p>';
        try {
            const response = await fetch('/api/announcements?eventType=event');
            if (!response.ok) throw new Error('Failed to fetch events.');
            const events = await response.json();

            studentEventsList.innerHTML = '';
            if (events.length === 0) {
                studentEventsList.innerHTML = '<p style="text-align: center;">No upcoming events have been posted yet.</p>';
                return;
            }

            events.forEach(event => {
                const card = document.createElement('div');
                card.className = 'announcement-card event-card';

                const postDate = new Date(event.createdAt).toLocaleString('en-US', {
                    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
                });

                const imagesHTML = (event.images || []).map(img => `<img src="${img}" alt="Event Image" class="announcement-card-image">`).join('');

                let eventDetailsHTML = '';
                if (event.eventType === 'event' && event.eventDate) {
                    const eventDate = new Date(event.eventDate.replace(/-/g, '/')).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                    const eventTime = event.eventTime ? new Date(`1970-01-01T${event.eventTime}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : 'N/A';
                    eventDetailsHTML = `
                        <div class="announcement-event-details">
                            <p><i class="fa-solid fa-calendar-alt"></i> <b>When:</b> ${eventDate} at ${eventTime}</p>
                            <p><i class="fa-solid fa-map-marker-alt"></i> <b>Where:</b> ${event.eventVenue || 'N/A'}</p>
                        </div>
                    `;
                }

                card.innerHTML = `
                    ${event.images && event.images.length > 0 ? `<div class="announcement-card-images-container">${imagesHTML}</div>` : ''}
                    <div class="announcement-card-body">
                        <div class="announcement-card-header">
                            <h3>${event.title}</h3>
                        </div>
                        ${eventDetailsHTML}
                        <div class="announcement-card-content">
                            ${event.content}
                        </div>
                        <div class="announcement-card-footer">
                            Posted on: ${postDate}
                        </div>
                    </div>
                `;
                studentEventsList.appendChild(card);
            });
        } catch (error) {
            console.error('Error loading events:', error);
            studentEventsList.innerHTML = `<p style="color: #dc2626; text-align: center;">Error loading events: ${error.message}</p>`;
        }
    }

    // --- Logout Logic ---
    logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        if (userEmail) {
            try {
                await fetch('/api/logout', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: userEmail })
                });
            } catch (error) {
                console.error('Logout API call failed, proceeding with client-side logout.', error);
            }
        }
        sessionStorage.clear();
        window.location.href = 'index.html';
    });

    // Initial load of officers and set default active view
    loadOfficers();
    loadFacultyRoster();
    // The click simulation is good, but let's also explicitly load announcements for the default view
    loadStudentAnnouncements();

    // --- Image Viewer Modal Logic ---
    const imageViewerModal = document.getElementById('image-viewer-modal');
    const fullImageView = document.getElementById('full-image-view');

    studentAnnouncementsList.addEventListener('click', (e) => {
        if (e.target && e.target.classList.contains('announcement-card-image')) {
            fullImageView.src = e.target.src;
            imageViewerModal.classList.add('show');
        }
    });

    studentEventsList.addEventListener('click', (e) => {
        if (e.target && e.target.classList.contains('announcement-card-image')) {
            fullImageView.src = e.target.src;
            imageViewerModal.classList.add('show');
        }
    });

    imageViewerModal.querySelector('.modal-close-btn').addEventListener('click', () => {
        imageViewerModal.classList.remove('show');
    });

    // --- Footer Quick Links Navigation ---
    document.querySelectorAll('.site-footer .footer-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.dataset.target;
            const correspondingNav = document.querySelector(`.sidebar-nav .nav-item[data-target="${targetId}"]`);
            if (correspondingNav) {
                correspondingNav.click();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });

    // --- Configurable Footer Social Media Links ---
    async function loadSocialLinks() {
        try {
            const response = await fetch('/api/settings/social-links');
            if (response.ok) {
                const links = await response.json();
                const fb = document.getElementById('footer-social-facebook');
                const ig = document.getElementById('footer-social-instagram');
                const tt = document.getElementById('footer-social-tiktok');
                
                if (links.facebook) {
                    fb.href = links.facebook;
                    fb.style.display = 'flex';
                } else {
                    fb.style.display = 'none';
                }
                
                if (links.instagram) {
                    ig.href = links.instagram;
                    ig.style.display = 'flex';
                } else {
                    ig.style.display = 'none';
                }
                
                if (links.tiktok) {
                    tt.href = links.tiktok;
                    tt.style.display = 'flex';
                } else {
                    tt.style.display = 'none';
                }
            }
        } catch (error) {
            console.error('Error loading social links:', error);
        }
    }
    loadSocialLinks();

    // --- Online Payment Modal Logic ---
    const payOnlineBtn = document.getElementById('pay-online-btn');
    const paymentModal = document.getElementById('payment-modal');
    const paymentModalClose = document.getElementById('payment-modal-close');
    const paymentTabs = document.querySelectorAll('.payment-tab');
    const paymentQrImg = document.getElementById('payment-qr-img');
    const paymentQrMessage = document.getElementById('payment-qr-message');
    
    let qrCodesData = { gcash: null, bank: null };
    
    async function fetchPaymentQRCodes() {
        try {
            const response = await fetch('/api/payment/qr-codes');
            if (response.ok) {
                qrCodesData = await response.json();
            }
        } catch (error) {
            console.error('Error fetching QR codes:', error);
        }
    }
    
    function showPaymentMethod(method) {
        // Toggle tabs active state
        paymentTabs.forEach(tab => {
            if (tab.dataset.method === method) {
                tab.classList.add('active');
                tab.style.background = 'var(--color-primary)';
                tab.style.color = 'white';
                tab.style.borderColor = 'var(--color-primary)';
            } else {
                tab.classList.remove('active');
                tab.style.background = '#f3f4f6';
                tab.style.color = 'var(--color-text-dark)';
                tab.style.borderColor = 'var(--color-border)';
            }
        });
        
        // Show corresponding QR Code
        const qrPath = qrCodesData[method];
        if (qrPath) {
            paymentQrImg.src = qrPath;
            paymentQrImg.style.display = 'block';
            paymentQrMessage.style.display = 'none';
        } else {
            paymentQrImg.style.display = 'none';
            paymentQrMessage.textContent = 'QR Code not available yet.';
            paymentQrMessage.style.display = 'block';
        }
    }
    
    // Fetch the council fee setting to pre-populate default amount
    let councilFeeAmount = 0;
    async function fetchCouncilFee() {
        try {
            const response = await fetch('/api/settings');
            if (response.ok) {
                const settings = await response.json();
                councilFeeAmount = parseFloat(settings.studentCouncilFee) || 0;
                // Show/hide Pay Online button based on setting
                const paymentActionCard = document.querySelector('.payment-action-card');
                if (paymentActionCard) {
                    paymentActionCard.style.display = settings.acceptOnlinePayments ? 'block' : 'none';
                }
            }
        } catch(e) { console.error('Failed to fetch council fee:', e); }
    }
    fetchCouncilFee();

    if (payOnlineBtn) {
        payOnlineBtn.addEventListener('click', async () => {
            paymentQrImg.style.display = 'none';
            paymentQrMessage.textContent = 'Loading QR code...';
            paymentQrMessage.style.display = 'block';
            paymentModal.classList.add('show');
            await fetchPaymentQRCodes();
            const activeTab = document.querySelector('.payment-tab.active');
            showPaymentMethod(activeTab ? activeTab.dataset.method : 'gcash');

            // Pre-populate form defaults
            const amountInput = document.getElementById('student-payment-amount');
            const dateInput = document.getElementById('student-payment-date');
            if (amountInput && councilFeeAmount > 0) amountInput.value = councilFeeAmount;
            if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

            // Reset form state
            const submitBtn = document.getElementById('student-payment-submit-btn');
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = ' Submit Payment'; }
        });
    }

    // Payment form submission
    const paymentSubmitForm = document.getElementById('payment-submit-form');
    if (paymentSubmitForm) {
        paymentSubmitForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = document.getElementById('student-payment-submit-btn');
            if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }
            
            const formData = new FormData(paymentSubmitForm);
            formData.append('email', userEmail);

            try {
                const response = await fetch('/api/fees/payment', {
                    method: 'POST',
                    body: formData
                });
                const result = await response.json();
                if (response.ok) {
                    alert('Payment submitted successfully! It will be reviewed by an admin.');
                    paymentModal.classList.remove('show');
                    paymentSubmitForm.reset();
                    loadStudentFeeData(); // Refresh fee view
                } else {
                    alert(`Error: ${result.message}`);
                    if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Payment'; }
                }
            } catch (error) {
                console.error('Payment submission error:', error);
                alert('An error occurred while submitting payment. Please try again.');
                if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Payment'; }
            }
        });
    }
    
    if (paymentModalClose) {
        paymentModalClose.addEventListener('click', () => {
            paymentModal.classList.remove('show');
        });
    }
    
    paymentTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            showPaymentMethod(tab.dataset.method);
        });
    });
    
    if (paymentModal) {
        paymentModal.addEventListener('click', (e) => {
            if (e.target === paymentModal) {
                paymentModal.classList.remove('show');
            }
        });
    }

    // --- Notification System ---
    const notificationBellBtn = document.getElementById('notification-bell-btn');
    const notificationDropdown = document.getElementById('notification-dropdown');
    const notificationBadge = document.getElementById('notification-badge');
    const notificationList = document.getElementById('notification-list');
    const markAllReadBtn = document.getElementById('mark-all-read-btn');
    
    async function updateUnreadCount() {
        if (!userEmail) return;
        try {
            const response = await fetch(`/api/notifications/unread-count?email=${encodeURIComponent(userEmail)}`);
            if (response.ok) {
                const data = await response.json();
                if (data.unreadCount > 0) {
                    notificationBadge.textContent = data.unreadCount;
                    notificationBadge.style.display = 'flex';
                } else {
                    notificationBadge.style.display = 'none';
                }
            }
        } catch (error) {
            console.error('Error fetching unread notification count:', error);
        }
    }
    
    async function loadNotificationsList() {
        if (!userEmail) return;
        try {
            const response = await fetch(`/api/notifications?email=${encodeURIComponent(userEmail)}`);
            if (response.ok) {
                const list = await response.json();
                notificationList.innerHTML = '';
                
                if (list.length === 0) {
                    notificationList.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--color-text-subtle); font-size: 13px;">No notifications yet.</div>';
                    return;
                }
                
                list.forEach(notif => {
                    const item = document.createElement('a'); // Changed to an anchor tag
                    item.href = notif.link || '#'; // Use link if available
                    item.className = `notification-item ${notif.isRead ? 'read' : 'unread'}`;
                    item.style.display = 'block'; // Make anchor a block element
                    item.style.padding = '12px 15px';
                    item.style.borderBottom = '1px solid var(--color-border)';
                    item.style.cursor = 'pointer';
                    
                    const timeString = new Date(notif.createdAt).toLocaleString('en-US', {
                        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                    });
                    
                    item.innerHTML = `
                        <div style="font-weight: ${notif.isRead ? '500' : '700'}; font-size: 13px; color: var(--color-text-dark); margin-bottom: 2px;">
                            ${notif.title}
                        </div>
                        <div style="font-size: 12px; color: var(--color-text-subtle); line-height: 1.4; margin-bottom: 4px; word-break: break-word;">
                            ${notif.message}
                        </div>
                        <div style="font-size: 10px; color: var(--color-text-subtle); text-align: right;">
                            ${timeString}
                        </div>
                    `;
                    
                    item.addEventListener('click', async (e) => {
                        e.preventDefault(); // Prevent default link behavior
                        if (!notif.isRead) {
                            try {
                                await fetch(`/api/notifications/${notif.id}/read`, {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ email: userEmail })
                                });
                                updateUnreadCount();
                            } catch (e) {
                                console.error('Error marking notification as read:', e);
                            }
                        }
                        notificationDropdown.style.display = 'none';

                        // Navigate to the link if it exists
                        if (notif.link) {
                            const targetId = notif.link.substring(1); // Remove '#'
                            const targetNavItem = document.querySelector(`.nav-item[data-target="${targetId}"]`);
                            if (targetNavItem) targetNavItem.click();
                        }
                    });
                    
                    notificationList.appendChild(item);
                });
            }
        } catch (error) {
            console.error('Error loading notifications list:', error);
        }
    }
    
    if (notificationBellBtn) {
        notificationBellBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (notificationDropdown.style.display === 'none' || !notificationDropdown.style.display) {
                notificationDropdown.style.display = 'block';
                loadNotificationsList();
            } else {
                notificationDropdown.style.display = 'none';
            }
        });
    }
    
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!userEmail) return;
            try {
                const response = await fetch('/api/notifications/read-all', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: userEmail })
                });
                if (response.ok) {
                    updateUnreadCount();
                    loadNotificationsList();
                }
            } catch (error) {
                console.error('Error marking all as read:', error);
            }
        });
    }
    
    // Close notification dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (notificationDropdown && !notificationDropdown.contains(e.target) && e.target !== notificationBellBtn && !notificationBellBtn.contains(e.target)) {
            notificationDropdown.style.display = 'none';
        }
    });
    
    // Initial fetch of unread count and set interval for polling
    updateUnreadCount();
    setInterval(updateUnreadCount, 10000);

    // --- Global ESC key listener to close modals ---
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            // Close all modals that use the .show class
            document.querySelectorAll('.modal-container.show').forEach(modal => {
                modal.classList.remove('show');
            });

            // Specifically close the notification dropdown which uses display style
            if (notificationDropdown && notificationDropdown.style.display === 'block') {
                notificationDropdown.style.display = 'none';
            }
        }
    });
});
