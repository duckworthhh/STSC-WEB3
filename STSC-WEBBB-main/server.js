const express = require('express');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const XLSX = require('xlsx'); // Added for Excel import/export
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3002;

// --- File Upload Configuration (Multer) ---
const UPLOADS_DIR = 'uploads';
// Create the uploads directory if it doesn't exist
if (!fs.existsSync(UPLOADS_DIR)){
    fs.mkdirSync(UPLOADS_DIR);
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOADS_DIR),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({ storage: storage });

// --- Middleware ---
// This allows our server to understand JSON data sent from the front-end
app.use(cors()); // Add this line to enable CORS for all routes
app.use(express.json());

// --- In-Memory Database (for simulation) ---
// In a real application, this would be a real database like MySQL or MongoDB.
// We'll start with a pre-defined admin account.
const USERS_FILE = path.join(__dirname, 'users.json');
let users = [];
let nextReceiptNumber = 1; // Global counter for receipt numbers for payments
let announcements = [];
let nextAnnouncementId = 1;

let systemSettings = {
    studentCouncilFee: 500,
    currentAcademicYear: '2023-2024', // Default academic year
    acceptOnlinePayments: true // Default to true
};
const SETTINGS_FILE = path.join(__dirname, 'settings.json');

function loadSystemSettings() {
    try {
        if (fs.existsSync(SETTINGS_FILE)) {
            const savedSettings = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
            systemSettings = { ...systemSettings, ...savedSettings };
        }
    } catch (error) { console.error('Error loading system settings:', error); }
}

function saveSystemSettings() {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(systemSettings, null, 2));
}
loadSystemSettings();

// --- Pending Payments Data ---
const PENDING_PAYMENTS_FILE = path.join(__dirname, 'pending_payments.json');
let pendingPayments = [];

function loadPendingPayments() {
    try {
        if (fs.existsSync(PENDING_PAYMENTS_FILE)) {
            const data = fs.readFileSync(PENDING_PAYMENTS_FILE, 'utf8');
            if (data.trim()) pendingPayments = JSON.parse(data);
        }
    } catch (e) { console.error('Error loading pending payments:', e); }
}
function savePendingPayments() {
    fs.writeFileSync(PENDING_PAYMENTS_FILE, JSON.stringify(pendingPayments, null, 2));
}

// --- QR Codes Data (Payment) ---
const QR_CODES_FILE = path.join(__dirname, 'qr_codes.json');
let qrCodes = { gcash: null, bank: null };

function loadQRCodes() {
    try {
        if (fs.existsSync(QR_CODES_FILE)) {
            const data = fs.readFileSync(QR_CODES_FILE, 'utf8');
            if (data.trim()) qrCodes = JSON.parse(data);
        }
    } catch (e) { console.error('Error loading QR codes:', e); }
}

function saveQRCodes() {
    fs.writeFileSync(QR_CODES_FILE, JSON.stringify(qrCodes, null, 2));
}

// --- Social Links Data ---
const SOCIAL_LINKS_FILE = path.join(__dirname, 'social_links.json');
let socialLinks = { facebook: '', instagram: '', tiktok: '' };

function loadSocialLinks() {
    try {
        if (fs.existsSync(SOCIAL_LINKS_FILE)) {
            const data = fs.readFileSync(SOCIAL_LINKS_FILE, 'utf8');
            if (data.trim()) socialLinks = JSON.parse(data);
        }
    } catch (e) { console.error('Error loading social links:', e); }
}

function saveSocialLinks() {
    fs.writeFileSync(SOCIAL_LINKS_FILE, JSON.stringify(socialLinks, null, 2));
}

// --- Notifications Data ---
const NOTIFICATIONS_FILE = path.join(__dirname, 'notifications.json');
let notifications = []; // { id, type, title, message, createdAt, readBy: [email] }
let nextNotificationId = 1;

function loadNotifications() {
    try {
        if (fs.existsSync(NOTIFICATIONS_FILE)) {
            const data = fs.readFileSync(NOTIFICATIONS_FILE, 'utf8');
            if (data.trim()) {
                const parsed = JSON.parse(data);
                notifications = parsed.notifications || [];
                nextNotificationId = parsed.nextId || 1;
            }
        }
    } catch (e) { console.error('Error loading notifications:', e); }
}

function saveNotifications() {
    fs.writeFileSync(NOTIFICATIONS_FILE, JSON.stringify({ notifications, nextId: nextNotificationId }, null, 2));
}

function loadUserData() {
    try {
        if (fs.existsSync(USERS_FILE)) {
            const fileData = fs.readFileSync(USERS_FILE, 'utf8');
            // If the file is empty, initialize with an empty array to avoid JSON.parse error
            if (fileData.trim() === '') {
                users = [];
                return;
            }
            users = JSON.parse(fileData);
            console.log('User data loaded from users.json');
        }
    } catch (error) {
        console.error('Error loading user data:', error);
        users = [];
    }
}

function saveUserData() {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
    console.log('User data saved to users.json');
}

// Let's create the admin user with a securely hashed password when the server starts.
async function createAdminUser() {
    const adminEmail = 'scitechsc@ceu.edu.ph';
    // Check if admin already exists (in case server restarts)
    if (!users.find(user => user.email === adminEmail)) {
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash('stscbatchadlaw2526', saltRounds);
        users.push({
            firstname: 'Admin',
            lastname: 'User',
            email: adminEmail,
            passwordHash: passwordHash,
            role: 'admin',
            lastSeen: null, // Added for admin
            studentnumber: 'ADM001', // Added for admin
            course: 'Admin', // Added for admin
            yearlevel: 'N/A', // Added for admin
            payments: []
        });
        console.log('Admin user created.');
        saveUserData();
    }
}

loadUserData();
createAdminUser();
createSystemUsers();
loadQRCodes();
loadSocialLinks();
loadNotifications();
loadPendingPayments();

// Function to create other system user roles on startup
async function createSystemUsers() {
    const systemUsers = [
        {
            email: 'coadmin@ceu.edu.ph',
            password: 'coadminpassword',
            role: 'co-admin',
            firstname: 'Co-Admin',
            lastname: 'User'
        },
        {
            email: 'feemanager@ceu.edu.ph',
            password: 'feemanagerpassword',
            role: 'fee-manager',
            firstname: 'Fee',
            lastname: 'Manager'
        },
        {
            email: 'announcementmanager@ceu.edu.ph',
            password: 'announcementpassword',
            role: 'announcement-manager',
            firstname: 'Announcement',
            lastname: 'Manager'
        }
    ];

    const saltRounds = 10;
    let usersAdded = false;

    for (const sysUser of systemUsers) {
        if (!users.find(user => user.email === sysUser.email)) {
            const passwordHash = await bcrypt.hash(sysUser.password, saltRounds);
            users.push({ ...sysUser, passwordHash, lastSeen: null, studentnumber: sysUser.role.toUpperCase().substring(0, 6), course: 'Staff', yearlevel: 'N/A', payments: [], feeEnrollments: [] });
            console.log(`${sysUser.role} user created.`);
            usersAdded = true;
        }
    }

    if (usersAdded) {
        saveUserData();
    }
}
// --- In-Memory Data for Officers ---
let officers = [
    { position: 'SCHOOL DEAN', name: 'DR. JULIETA Z. DUNGCA', photo: 'SCITECH LOGO.png', course: '', email: '', type: 'main' },
    { position: 'ADVISER', name: 'MRS. KRISTINA SALAZAR-PASCUA', photo: 'SCITECH LOGO.png', course: '', email: '', type: 'main' },
    { position: 'PRESIDENT', name: 'KRISTINE MAE D. ABILA', photo: 'SCITECH LOGO.png', course: 'BS in Computer Science', email: '', type: 'main' },
    { position: 'VICE PRESIDENT', name: 'ALTHEA KATE M. BULAWAN', photo: 'SCITECH LOGO.png', course: 'BS in Information Technology', email: '', type: 'main' },
    { position: 'SECRETARY', name: 'JAMES HENRY P. BACULO', photo: 'SCITECH LOGO.png', course: 'BS in Psychology', email: '', type: 'main' },
    { position: 'TREASURER', name: 'EMILLE RANA G. APITANA', photo: 'SCITECH LOGO.png', course: 'BS in Cosmetic Science', email: '', type: 'main' },
    { position: 'AUDITOR', name: 'JOHN CRISTOPHER M. MEDINACELI', photo: 'SCITECH LOGO.png', course: 'BS in Biology', email: '', type: 'main' },
    { position: 'P.R.O.', name: 'ALDRENSON MERRICK L. LIBOT', photo: 'SCITECH LOGO.png', course: 'BS in Information Technology', email: '', type: 'main' },
    { position: 'JVP INTERNAL', name: 'JVP INTERNAL', photo: 'SCITECH LOGO.png', course: '', email: '', type: 'main' },
    { position: 'JVP EXTERNAL', name: 'JVP EXTERNAL', photo: 'SCITECH LOGO.png', course: '', email: '', type: 'main' },
    { position: 'JUNIOR VICE PRESIDENT', name: 'JOHN DANNIELLE L.SANTOS', photo: 'SCITECH LOGO.png', course: 'BS in Computer Science', email: '', type: 'junior' },
    { position: 'JUNIOR SECRETARY', name: 'SOPHIA CORRINE B. UY', photo: 'SCITECH LOGO.png', course: 'BS in Psychology', email: '', type: 'junior' },
    { position: 'JUNIOR TREASURER', name: 'JEAH P. BAYODOC', photo: 'SCITECH LOGO.png', course: 'BS in Cosmetic Science', email: '', type: 'junior' },
    { position: 'JUNIOR AUDITOR', name: 'MYNAH P. DOROJA', photo: 'SCITECH LOGO.png', course: 'BS in Biology', email: '', type: 'junior' },
    { position: 'JUNIOR P.R.O.', name: 'THOMAS JUSTIN M. INGAL', photo: 'SCITECH LOGO.png', course: 'BS in Information Technology', email: '', type: 'junior' },
];

// --- In-Memory Data for Faculty Members ---
const FACULTY_FILE = path.join(__dirname, 'faculty.json');
let facultyMembers = [];
let nextFacultyId = 1;

function loadFacultyData() {
    try {
        if (fs.existsSync(FACULTY_FILE)) {
            const data = fs.readFileSync(FACULTY_FILE, 'utf8');
            if (data.trim()) {
                const parsed = JSON.parse(data);
                facultyMembers = parsed.members || facultyMembers;
                nextFacultyId = parsed.nextId || nextFacultyId;
            }
        }
        const legacyPhotosReplaced = facultyMembers.some(member => member.photo === 'STUDENT COUNCIL LOGO.png');
        if (legacyPhotosReplaced) {
            facultyMembers.forEach(member => { if (member.photo === 'STUDENT COUNCIL LOGO.png') member.photo = 'SCITECH LOGO.png'; });
            saveFacultyData();
        }
    } catch (e) { console.error('Error loading faculty data:', e); }
}

function saveFacultyData() {
    fs.writeFileSync(FACULTY_FILE, JSON.stringify({ members: facultyMembers, nextId: nextFacultyId }, null, 2));
}

// --- In-Memory Data for Student Council Members ---
const COUNCIL_FILE = path.join(__dirname, 'council.json');
let councilMembers = [
    { id: 12, name: 'DR. JULIETA Z. DUNGCA', position: 'SCHOOL DEAN', email: '', course: '', photo: 'SCITECH LOGO.png' },
    { id: 13, name: 'MRS. KRISTINA SALAZAR-PASCUA', position: 'ADVISER', email: '', course: '', photo: 'SCITECH LOGO.png' },
    { id: 1, name: 'KRISTINE MAE D. ABILA', position: 'PRESIDENT', email: '', course: 'BS in Computer Science', photo: 'SCITECH LOGO.png' },
    { id: 2, name: 'ALTHEA KATE M. BULAWAN', position: 'VICE PRESIDENT', email: '', course: 'BS in Information Technology', photo: 'SCITECH LOGO.png' },
    { id: 3, name: 'JAMES HENRY P. BACULO', position: 'SECRETARY', email: '', course: 'BS in Psychology', photo: 'SCITECH LOGO.png' },
    { id: 4, name: 'EMILLE RANA G. APITANA', position: 'TREASURER', email: '', course: 'BS in Cosmetic Science', photo: 'SCITECH LOGO.png' },
    { id: 5, name: 'JOHN CRISTOPHER M. MEDINACELI', position: 'AUDITOR', email: '', course: 'BS in Biology', photo: 'SCITECH LOGO.png' },
    { id: 6, name: 'ALDRENSON MERRICK L. LIBOT', position: 'P.R.O.', email: '', course: 'BS in Information Technology', photo: 'SCITECH LOGO.png' },
    { id: 14, name: 'JVP INTERNAL', position: 'JVP INTERNAL', email: '', course: '', photo: 'SCITECH LOGO.png' },
    { id: 15, name: 'JVP EXTERNAL', position: 'JVP EXTERNAL', email: '', course: '', photo: 'SCITECH LOGO.png' },
    { id: 7, name: 'JOHN DANNIELLE L.SANTOS', position: 'JUNIOR VICE PRESIDENT', email: '', course: 'BS in Computer Science', photo: 'SCITECH LOGO.png' },
    { id: 8, name: 'SOPHIA CORRINE B. UY', position: 'JUNIOR SECRETARY', email: '', course: 'BS in Psychology', photo: 'SCITECH LOGO.png' },
    { id: 9, name: 'JEAH P. BAYODOC', position: 'JUNIOR TREASURER', email: '', course: 'BS in Cosmetic Science', photo: 'SCITECH LOGO.png' },
    { id: 10, name: 'MYNAH P. DOROJA', position: 'JUNIOR AUDITOR', email: '', course: 'BS in Biology', photo: 'SCITECH LOGO.png' },
    { id: 11, name: 'THOMAS JUSTIN M. INGAL', position: 'JUNIOR P.R.O.', email: '', course: 'BS in Information Technology', photo: 'SCITECH LOGO.png' },
];
let nextCouncilId = 16;

function loadCouncilData() {
    try {
        if (fs.existsSync(COUNCIL_FILE)) {
            const data = fs.readFileSync(COUNCIL_FILE, 'utf8');
            if (data.trim()) {
                const parsed = JSON.parse(data);
                councilMembers = parsed.members || councilMembers;
                nextCouncilId = parsed.nextId || nextCouncilId;
            }
        }
        // Older saved council files predate the two JVP roles. Add them once in
        // the intended hierarchy (after P.R.O. and before junior officers).
        const jvpRoles = ['JVP INTERNAL', 'JVP EXTERNAL'];
        let changed = false;
        councilMembers.forEach(member => {
            if (member.photo === 'STUDENT COUNCIL LOGO.png') {
                member.photo = 'SCITECH LOGO.png';
                changed = true;
            }
        });
        jvpRoles.forEach((position, index) => {
            if (!councilMembers.some(member => member.position === position)) {
                const proIndex = councilMembers.findIndex(member => member.position === 'P.R.O.');
                councilMembers.splice(proIndex >= 0 ? proIndex + 1 + index : councilMembers.length, 0, {
                    id: nextCouncilId++, name: position, position, email: '', course: '', photo: 'SCITECH LOGO.png'
                });
                changed = true;
            }
        });
        if (changed) saveCouncilData();
    } catch (e) { console.error('Error loading council data:', e); }
}

function saveCouncilData() {
    fs.writeFileSync(COUNCIL_FILE, JSON.stringify({ members: councilMembers, nextId: nextCouncilId }, null, 2));
}

// These datasets must be initialized after their file constants are declared.
loadFacultyData();
loadCouncilData();

// --- In-Memory Data for Roles and Permissions ---
let rolesAndPermissions = {
    'admin': {
        name: 'Admin (All Access)',
        description: 'Has full access to all system features.',
        permissions: {
            can_manage_officers: true,
            can_manage_users: true,
            can_manage_fees: true,
            can_manage_announcements: true,
            can_view_reports: true,
            can_manage_settings: true,
            can_manage_roles: true,
        },
        isEditable: false
    },
    'co-admin': {
        name: 'Co-Admin',
        description: 'Assists with officer and user management.',
        permissions: {
            can_manage_officers: true,
            can_manage_users: true,
            can_manage_fees: false,
            can_manage_announcements: false,
            can_view_reports: true,
            can_manage_settings: false,
            can_manage_roles: false,
        },
        isEditable: true
    },
    'fee-manager': {
        name: 'Fee Management',
        description: 'Manages student fees and can view reports.',
        permissions: {
            can_manage_officers: true,
            can_manage_users: false,
            can_manage_fees: true,
            can_view_reports: true,
            can_manage_announcements: true,
            can_manage_settings: false,
            can_manage_roles: false,
        },
        isEditable: true
    },
    'announcement-manager': {
        name: 'Announcement Manager',
        description: 'Can create and manage system-wide announcements.',
        permissions: { can_manage_officers: false, can_manage_users: false, can_manage_fees: false, can_view_reports: false, can_manage_announcements: true, can_manage_settings: false, can_manage_roles: false, },
        isEditable: true
    },
    'student': { name: 'Student', description: 'Default role for all registered students.', permissions: {}, isEditable: false },
    'teacher': {
        name: 'Teacher',
        description: 'Teacher accounts with access to Dashboard, Announcements, and Events.',
        permissions: {
            can_manage_officers: false,
            can_manage_users: false,
            can_manage_fees: false,
            can_manage_announcements: true,
            can_view_reports: false,
            can_manage_settings: false,
            can_manage_roles: false,
        },
        isEditable: true
    }
};

// --- Faculty Member API Endpoints ---

// GET /api/faculty
app.get('/api/faculty', (req, res) => {
    res.status(200).json(facultyMembers);
});

// POST /api/faculty - Add a new faculty member
app.post('/api/faculty', upload.single('photo'), (req, res) => {
    const { name, position, email, department } = req.body;
    if (!name || !position) return res.status(400).json({ message: 'Name and position are required.' });
    let photo = 'SCITECH LOGO.png';
    if (req.file) photo = `/${UPLOADS_DIR}/${req.file.filename}`;
    const newMember = { id: nextFacultyId++, name, position, email: email || '', department: department || '', photo };
    facultyMembers.push(newMember);
    saveFacultyData();
    res.status(201).json({ message: 'Faculty member added.', member: newMember });
});

// PUT /api/faculty/:id - Update a faculty member
app.put('/api/faculty/:id', upload.single('photo'), (req, res) => {
    if (req.params.id === 'order') {
        const { order } = req.body;
        if (!Array.isArray(order) || order.length !== facultyMembers.length) {
            return res.status(400).json({ message: 'Invalid faculty order data.' });
        }
        const orderedMembers = order.map(id => facultyMembers.find(member => member.id == id));
        if (orderedMembers.some(member => !member) || new Set(order).size !== order.length) {
            return res.status(400).json({ message: 'Invalid faculty order data.' });
        }
        facultyMembers = orderedMembers;
        saveFacultyData();
        return res.status(200).json({ message: 'Faculty order updated.' });
    }
    const id = parseInt(req.params.id);
    const member = facultyMembers.find(m => m.id === id);
    if (!member) return res.status(404).json({ message: 'Faculty member not found.' });
    const { name, position, email, department } = req.body;
    if (name) member.name = name;
    if (position) member.position = position;
    if (email !== undefined) member.email = email;
    if (department !== undefined) member.department = department;
    if (req.file) member.photo = `/${UPLOADS_DIR}/${req.file.filename}`;
    saveFacultyData();
    res.status(200).json({ message: 'Faculty member updated.', member });
});

// DELETE /api/faculty/:id
app.delete('/api/faculty/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const idx = facultyMembers.findIndex(m => m.id === id);
    if (idx === -1) return res.status(404).json({ message: 'Faculty member not found.' });
    facultyMembers.splice(idx, 1);
    saveFacultyData();
    res.status(200).json({ message: 'Faculty member removed.' });
});

// PUT /api/faculty/order - Reorder faculty members
app.put('/api/faculty/order', (req, res) => {
    const { order } = req.body;
    if (!Array.isArray(order)) {
        return res.status(400).json({ message: 'Invalid order data.' });
    }

    const orderedMembers = order.map(id => facultyMembers.find(m => m.id == id)).filter(Boolean);
    
    // Replace the old array with the newly ordered one
    facultyMembers = orderedMembers;
    saveFacultyData();
    res.status(200).json({ message: 'Faculty order updated.' });
});

// GET /api/faculty-for-dashboard - A dedicated endpoint for the student dashboard view
app.get('/api/faculty-for-dashboard', (req, res) => {
    res.status(200).json(facultyMembers);
});

// --- Student Council Member API Endpoints ---

// GET /api/council
app.get('/api/council', (req, res) => {
    res.status(200).json(councilMembers);
});

// POST /api/council - Add a new council member
app.post('/api/council', upload.single('photo'), (req, res) => {
    const { name, position, email, course } = req.body;
    if (!name || !position) return res.status(400).json({ message: 'Name and position are required.' });
    let photo = 'SCITECH LOGO.png';
    if (req.file) photo = `/${UPLOADS_DIR}/${req.file.filename}`;
    const newMember = { id: nextCouncilId++, name, position, email: email || '', course: course || '', photo };
    councilMembers.push(newMember);
    saveCouncilData();
    res.status(201).json({ message: 'Council member added.', member: newMember });
});

// PUT /api/council/:id - Update a council member
app.put('/api/council/:id', upload.single('photo'), (req, res) => {
    if (req.params.id === 'order') {
        const { order } = req.body;
        if (!Array.isArray(order) || order.length !== councilMembers.length) {
            return res.status(400).json({ message: 'Invalid council order data.' });
        }
        const orderedMembers = order.map(id => councilMembers.find(member => member.id == id));
        if (orderedMembers.some(member => !member) || new Set(order).size !== order.length) {
            return res.status(400).json({ message: 'Invalid council order data.' });
        }
        councilMembers = orderedMembers;
        saveCouncilData();
        return res.status(200).json({ message: 'Council order updated.' });
    }
    const id = parseInt(req.params.id);
    const member = councilMembers.find(m => m.id === id);
    if (!member) return res.status(404).json({ message: 'Council member not found.' });
    const { name, position, email, course } = req.body;
    if (name) member.name = name;
    if (position) member.position = position;
    if (email !== undefined) member.email = email;
    if (course !== undefined) member.course = course;
    if (req.file) member.photo = `/${UPLOADS_DIR}/${req.file.filename}`;
    saveCouncilData();
    res.status(200).json({ message: 'Council member updated.', member });
});

// DELETE /api/council/:id
app.delete('/api/council/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const idx = councilMembers.findIndex(m => m.id === id);
    if (idx === -1) return res.status(404).json({ message: 'Council member not found.' });
    councilMembers.splice(idx, 1);
    saveCouncilData();
    res.status(200).json({ message: 'Council member removed.' });
});

// PUT /api/council/order - Reorder council members
app.put('/api/council/order', (req, res) => {
    const { order } = req.body;
    if (!Array.isArray(order)) {
        return res.status(400).json({ message: 'Invalid order data.' });
    }

    const orderedMembers = order.map(id => councilMembers.find(m => m.id == id)).filter(Boolean);

    // Replace the old array with the newly ordered one
    councilMembers = orderedMembers;
    saveCouncilData();
    res.status(200).json({ message: 'Council member order updated.' });
});

// --- Announcements API Endpoints ---

// GET /api/announcements
app.get('/api/announcements', (req, res) => {
    const searchTerm = (req.query.search || '').toLowerCase();
    const eventTypeFilter = req.query.eventType;
    let filteredAnnouncements = announcements;

    if (eventTypeFilter) {
        if (eventTypeFilter === 'general') {
            // For 'general', include announcements that are explicitly 'general' or have no type defined yet.
            filteredAnnouncements = announcements.filter(ann => ann.eventType === 'general' || ann.eventType == null);
        } else {
            // For other types (like 'event'), match exactly.
            filteredAnnouncements = announcements.filter(ann => ann.eventType === eventTypeFilter);
        }
    }

    if (searchTerm) {
        filteredAnnouncements = filteredAnnouncements.filter(ann => {
            return ann.title.toLowerCase().includes(searchTerm) ||
                   ann.content.toLowerCase().includes(searchTerm);
        });
    }

    // Sort by most recent first
    const sortedAnnouncements = [...filteredAnnouncements].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.status(200).json(sortedAnnouncements);
});

// POST /api/announcements
app.post('/api/announcements', upload.array('images'), (req, res) => {
    const { title, content, eventType, eventDate, eventTime, eventVenue } = req.body;
    if (!title || !content) {
        return res.status(400).json({ message: 'Title and content are required.' });
    }
    const newAnnouncement = {
        id: nextAnnouncementId++,
        title,
        content,
        createdAt: new Date().toISOString(),
        // Keep dashboard cards visually consistent when no custom image is supplied.
        images: ['SCITECH LOGO.png'],
        eventType: eventType || 'general',
        eventDate: eventDate || null,
        eventTime: eventTime || null,
        eventVenue: eventVenue || null
    };
    if (req.files && req.files.length > 0) {
        newAnnouncement.images = req.files.map(file => `/${UPLOADS_DIR}/${file.filename}`);
    }
    announcements.push(newAnnouncement);
    console.log(`New announcement created: "${title}"`);

    // Create a broadcast notification
    const notificationTitle = eventType === 'event' ? `New Event: ${title}` : `New Announcement: ${title}`;
    const notificationLink = eventType === 'event' ? '#events-view' : '#announcements-view';
    const newNotification = {
        id: nextNotificationId++,
        type: eventType === 'event' ? 'event' : 'announcement',
        title: notificationTitle,
        message: content.substring(0, 100) + (content.length > 100 ? '...' : ''),
        createdAt: new Date().toISOString(),
        link: notificationLink,
        readBy: []
    };
    notifications.push(newNotification);
    saveNotifications();

    res.status(201).json({ message: 'Announcement created successfully.', announcement: newAnnouncement });
});

// PUT /api/announcements/:id
app.put('/api/announcements/:id', upload.array('images'), (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { title, content, existingImages, eventType, eventDate, eventTime, eventVenue } = req.body;
    const announcement = announcements.find(a => a.id === id);

    if (!announcement) {
        return res.status(404).json({ message: 'Announcement not found.' });
    }
    if (!title || !content) {
        return res.status(400).json({ message: 'Title and content are required.' });
    }

    announcement.title = title;
    announcement.content = content;
    announcement.updatedAt = new Date().toISOString();

    // Update event details
    announcement.eventType = eventType || 'general';
    announcement.eventDate = eventDate || null;
    announcement.eventTime = eventTime || null;
    announcement.eventVenue = eventVenue || null;

    let finalImages = [];
    if (existingImages) {
        finalImages = existingImages.split(',').filter(p => p); // filter out empty strings from split
    }
    if (req.files && req.files.length > 0) {
        const newImages = req.files.map(file => `/${UPLOADS_DIR}/${file.filename}`);
        finalImages = finalImages.concat(newImages);
    }

    if (finalImages.length > 0) {
        announcement.images = finalImages;
    } else {
        delete announcement.images;
    }

    console.log(`Announcement ${id} updated.`);
    res.status(200).json({ message: 'Announcement updated successfully.', announcement });
});

// --- Role Management API Endpoints ---

// GET /api/roles - Endpoint to fetch all roles and permissions
app.get('/api/roles', (req, res) => {
    res.status(200).json(rolesAndPermissions);
});

// PUT /api/roles - Endpoint to update permissions for all roles
app.put('/api/roles', (req, res) => {
    const updatedRoles = req.body;

    for (const roleKey in updatedRoles) {
        if (rolesAndPermissions[roleKey] && rolesAndPermissions[roleKey].isEditable) {
            // Only update permissions for editable roles
            if (updatedRoles[roleKey].permissions) {
                rolesAndPermissions[roleKey].permissions = updatedRoles[roleKey].permissions;
            }
            // Also update name and description
            if (updatedRoles[roleKey].roleName) {
                rolesAndPermissions[roleKey].name = updatedRoles[roleKey].roleName;
                rolesAndPermissions[roleKey].description = updatedRoles[roleKey].description || '';
            }
        }
    }

    console.log('Roles and permissions have been updated.');
    res.status(200).json({ message: 'Roles updated successfully!' });
});

// POST /api/roles - Endpoint to create a new role
app.post('/api/roles', (req, res) => {
    const { roleName, roleKey, description } = req.body;

    if (!roleName || !roleKey) {
        return res.status(400).json({ message: 'Role Name and Role Key are required.' });
    }

    const key = roleKey.toLowerCase().trim();
    if (!/^[a-z0-9-]+$/.test(key)) {
        return res.status(400).json({ message: 'Role Key must only contain lowercase letters, numbers, and hyphens.' });
    }

    if (rolesAndPermissions[key]) {
        return res.status(409).json({ message: `Role Key '${key}' already exists.` });
    }

    rolesAndPermissions[key] = {
        name: roleName,
        description: description || '',
        permissions: {
            can_manage_officers: false,
            can_manage_users: false,
            can_manage_fees: false,
            can_manage_announcements: false,
            can_view_reports: false,
            can_manage_settings: false,
            can_manage_roles: false,
        },
        isEditable: true
    };

    console.log(`New role created: ${roleName} (${key})`);
    res.status(201).json({ message: 'Role created successfully!', newRole: rolesAndPermissions[key] });
});

// DELETE /api/roles/:roleKey - Endpoint to delete a role
app.delete('/api/roles/:roleKey', (req, res) => {
    const { roleKey } = req.params;

    if (!rolesAndPermissions[roleKey] || !rolesAndPermissions[roleKey].isEditable) {
        return res.status(403).json({ message: 'This role cannot be deleted.' });
    }

    if (users.some(user => user.role === roleKey)) {
        return res.status(400).json({ message: `Cannot delete role. It is currently assigned to one or more users.` });
    }

    delete rolesAndPermissions[roleKey];
    console.log(`Role '${roleKey}' has been deleted.`);
    res.status(200).json({ message: 'Role deleted successfully.' });
});

// GET /api/permissions - Endpoint to fetch all available permission keys and labels
app.get('/api/permissions', (req, res) => {
    res.status(200).json([
        { key: 'can_manage_officers', label: 'Manage Officers' },
        { key: 'can_manage_users', label: 'Manage Users' },
        { key: 'can_manage_fees', label: 'Manage Fees' },
        { key: 'can_manage_announcements', label: 'Manage Announcements' },
        { key: 'can_view_reports', label: 'View Reports' },
        { key: 'can_manage_settings', label: 'Manage Settings' },
        { key: 'can_manage_roles', label: 'Manage Roles' }
    ]);
});

// DELETE /api/announcements/:id
app.delete('/api/announcements/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const index = announcements.findIndex(a => a.id === id);

    if (index === -1) {
        return res.status(404).json({ message: 'Announcement not found.' });
    }

    announcements.splice(index, 1);
    console.log(`Announcement ${id} deleted.`);
    res.status(200).json({ message: 'Announcement deleted successfully.' });
});


// --- User Management API Endpoints ---

// GET /api/users - Endpoint to fetch all registered users
app.get('/api/users', (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10; // Default to 10 users per page
    const searchTerm = (req.query.search || '').toLowerCase();
    const roleFilter = req.query.role;
    const programFilter = (req.query.program || '').toLowerCase();
    const yearLevelFilter = (req.query.yearLevel || '');
    const sectionFilter = (req.query.section || '').toLowerCase();
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;

    const onlineThreshold = Date.now() - (2 * 60 * 1000); // 2 minutes ago

    let allUsers = users;

    if (roleFilter) {
        allUsers = allUsers.filter(user => user.role === roleFilter);
    }

    if (programFilter) {
        allUsers = allUsers.filter(user => (user.course || '').toLowerCase() === programFilter);
    }
    if (yearLevelFilter) {
        allUsers = allUsers.filter(user => (user.yearlevel || '') === yearLevelFilter);
    }
    if (sectionFilter) {
        allUsers = allUsers.filter(user => (user.section || '').toLowerCase().includes(sectionFilter));
    }

    if (searchTerm) {
        allUsers = allUsers.filter(user => {
            const fullName = `${user.firstname || ''} ${user.lastname || ''}`.toLowerCase();
            const studentNumber = (user.studentnumber || '').toLowerCase();
            const program = (user.course || '').toLowerCase();
            const level = (user.yearlevel || '').toLowerCase();
            const section = (user.section || '').toLowerCase();
            return fullName.includes(searchTerm) 
                || user.email.toLowerCase().includes(searchTerm)
                || studentNumber.includes(searchTerm)
                || program.includes(searchTerm)
                || level.includes(searchTerm)
                || section.includes(searchTerm);
        });
    }

    // In a real app, you'd add admin authentication here.
    // We remove the password hash before sending the user data.
    const usersForAdmin = allUsers.map(user => {
        const { passwordHash, ...userWithoutPassword } = user;
        
        // Determine online status
        const status = (user.lastSeen && user.lastSeen > onlineThreshold) ? 'Online' : 'Offline';

        return {
            ...userWithoutPassword,
            status: status
        };
    });

    const paginatedUsers = usersForAdmin.slice(startIndex, endIndex);

    res.status(200).json({
        totalItems: usersForAdmin.length,
        // Ensure totalPages is at least 1, even if there are 0 users
        totalPages: Math.max(1, Math.ceil(usersForAdmin.length / limit)),
        currentPage: page,
        users: paginatedUsers
    });
});

// DELETE /api/users/:email - Endpoint to delete a user
app.delete('/api/users/:email', (req, res) => {
    // In a real app, you'd add admin authentication here.
    const emailToDelete = req.params.email;
    const userIndex = users.findIndex(user => user.email === emailToDelete);

    if (userIndex === -1) {
        return res.status(404).json({ message: 'User not found.' });
    }

    // Prevent admin from deleting themselves
    if (users[userIndex].role === 'admin') {
        return res.status(400).json({ message: 'Cannot delete the admin account.' });
    }

    users.splice(userIndex, 1);
    console.log(`User with email ${emailToDelete} has been deleted.`);
    saveUserData();
    res.status(200).json({ message: 'User deleted successfully.' });
});

// GET /api/users/export - Endpoint to export user data to Excel
app.get('/api/users/export', (req, res) => {
    try {
        const searchTerm = (req.query.search || '').toLowerCase();
        const roleFilter = req.query.role;
        const programFilter = (req.query.program || '').toLowerCase();
        const yearLevelFilter = (req.query.yearLevel || '');
        const sectionFilter = (req.query.section || '').toLowerCase();
        let allUsers = users;

        if (roleFilter) {
            allUsers = allUsers.filter(user => user.role === roleFilter);
        }

        if (programFilter) {
            allUsers = allUsers.filter(user => (user.course || '').toLowerCase() === programFilter);
        }
        if (yearLevelFilter) {
            allUsers = allUsers.filter(user => (user.yearlevel || '') === yearLevelFilter);
        }
        if (sectionFilter) {
            allUsers = allUsers.filter(user => (user.section || '').toLowerCase().includes(sectionFilter));
        }

        if (searchTerm) {
            allUsers = allUsers.filter(user => {
                const fullName = `${user.firstname || ''} ${user.lastname || ''}`.toLowerCase();
                const studentNumber = (user.studentnumber || '').toLowerCase();
                const program = (user.course || '').toLowerCase();
                const level = (user.yearlevel || '').toLowerCase();
                const section = (user.section || '').toLowerCase();
                return fullName.includes(searchTerm) 
                    || user.email.toLowerCase().includes(searchTerm)
                    || studentNumber.includes(searchTerm)
                    || program.includes(searchTerm)
                    || level.includes(searchTerm)
                    || section.includes(searchTerm);
            });
        }

        const exportData = allUsers.map(user => {
            const { passwordHash, payments, feeEnrollments, lastSeen, ...userToExport } = user;
            return {
                'Last Name': userToExport.lastname,
                'First Name': userToExport.firstname,
                'Middle Name': userToExport.middlename || 'N/A',
                'Email Address': userToExport.email,
                'Student Number': userToExport.studentnumber || 'N/A',
                'Program': userToExport.course ? userToExport.course.toUpperCase() : 'N/A',
                'Level': userToExport.yearlevel || 'N/A',
                'Section': userToExport.section || 'N/A',
                'Gender': userToExport.gender || 'N/A',
                'Date of Birth': userToExport.dob ? new Date(userToExport.dob).toLocaleDateString() : 'N/A',
                'Role': userToExport.role,
            };
        });

        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Users');
        const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });

        const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        const filename = `student.masterlist_${date}.xlsx`;
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);
    } catch (error) {
        console.error("Error generating user export:", error);
        res.status(500).send("Failed to generate Excel file.");
    }
});

// --- Fee Management API Endpoints ---

// GET /api/fees/summary - Endpoint to get summary statistics for fees
app.get('/api/fees/summary', (req, res) => {
    const studentUsers = users.filter(u => u.role === 'student');
    const totalStudents = studentUsers.length;

    let paidStudents = 0;
    let totalAmountCollected = 0;
    
    studentUsers.forEach(student => { // Filter payments by current academic year for summary
        const totalPaid = (student.payments || []).filter(p => p.academicYear === systemSettings.currentAcademicYear).reduce((sum, p) => sum + p.amount, 0);
        if (totalPaid >= systemSettings.studentCouncilFee) {
            paidStudents++;
        }
        totalAmountCollected += totalPaid;
    });

    const unpaidStudents = totalStudents - paidStudents;
    const expectedCollection = totalStudents * systemSettings.studentCouncilFee;

    res.status(200).json({
        totalStudents,
        paidStudents,
        unpaidStudents,
        totalAmountCollected,
        expectedCollection
    });
});

// GET /api/fees/export/all - Endpoint to export paid and unpaid students into a single Excel file with two sheets
app.get('/api/fees/export/all', (req, res) => {
    try {
        const academicYear = req.query.academicYear || systemSettings.currentAcademicYear;
        const studentUsers = users.filter(u => u.role === 'student');

        // Logic for Paid Students
        const paidStudentsData = studentUsers.map(student => {
            const paymentsForYear = (student.payments || []).filter(p => p.academicYear === academicYear);
            const totalPaidForYear = paymentsForYear.reduce((sum, p) => sum + p.amount, 0);

            if (totalPaidForYear >= systemSettings.studentCouncilFee) {
                return {
                    'Student Name': `${student.firstname} ${student.lastname}`,
                    'Student Number': student.studentnumber || 'N/A',
                    'Email': student.email,
                    'Course': student.course ? student.course.toUpperCase() : 'N/A',
                    'Year Level': student.yearlevel || 'N/A',
                    '1st Semester Status': getSemesterPaymentStatus(student, '1st Semester', academicYear),
                    '2nd Semester Status': getSemesterPaymentStatus(student, '2nd Semester', academicYear),
                    'Summer Semester Status': getSemesterPaymentStatus(student, 'Summer', academicYear),
                    'Total Paid': totalPaidForYear
                };
            }
            return null;
        }).filter(Boolean);

        // Logic for Unpaid Students
        const unpaidStudentsData = studentUsers.map(student => {
            const paymentsForYear = (student.payments || []).filter(p => p.academicYear === academicYear);
            const totalPaidForYear = paymentsForYear.reduce((sum, p) => sum + p.amount, 0);

            if (totalPaidForYear < systemSettings.studentCouncilFee) {
                const balance = systemSettings.studentCouncilFee - totalPaidForYear;
                return {
                    'Student Name': `${student.firstname} ${student.lastname}`,
                    'Student Number': student.studentnumber || 'N/A',
                    'Email': student.email,
                    'Course': student.course ? student.course.toUpperCase() : 'N/A',
                    'Year Level': student.yearlevel || 'N/A',
                    '1st Semester Status': getSemesterPaymentStatus(student, '1st Semester', academicYear),
                    '2nd Semester Status': getSemesterPaymentStatus(student, '2nd Semester', academicYear),
                    'Summer Semester Status': getSemesterPaymentStatus(student, 'Summer', academicYear),
                    'Total Paid': totalPaidForYear,
                    'Balance': balance
                };
            }
            return null;
        }).filter(Boolean);

        // Create a new workbook
        const wb = XLSX.utils.book_new();

        // Create sheets from the data
        const wsPaid = XLSX.utils.json_to_sheet(paidStudentsData);
        const wsUnpaid = XLSX.utils.json_to_sheet(unpaidStudentsData);

        // Append sheets to the workbook
        XLSX.utils.book_append_sheet(wb, wsPaid, 'Paid Students');
        XLSX.utils.book_append_sheet(wb, wsUnpaid, 'Unpaid Students');

        // Generate a buffer
        const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });

        // Set headers and send the file
        res.setHeader('Content-Disposition', `attachment; filename="student_fee_masterlist_${academicYear}.xlsx"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);
    } catch (error) {
        console.error("Error generating masterlist export:", error);
        res.status(500).send("Failed to generate Excel file.");
    }
});

// GET /api/fees/students - Endpoint to get student fee details with pagination and search
app.get('/api/fees/students', (req, res) => {
    try {
        const page = parseInt(req.query.page, 10) || 1;
        const limit = parseInt(req.query.limit, 10) || 10;
        const searchTerm = (req.query.search || '').toLowerCase();
        const startIndex = (page - 1) * limit;
        const endIndex = page * limit;
        
        // Fetch all users who are required to pay fees (i.e., students)
        let studentUsers = users.filter(u => u.role === 'student');

        if (searchTerm) {
            studentUsers = studentUsers.filter(student => {
                const fullName = `${student.firstname || ''} ${student.lastname || ''}`.toLowerCase();
                const studentNumber = (student.studentnumber || '').toLowerCase();
                return fullName.includes(searchTerm) 
                    || student.email.toLowerCase().includes(searchTerm)
                    || studentNumber.includes(searchTerm);
            });
        }

        const feeDetails = studentUsers.map(student => {
            const totalPaidOverall = (student.payments || []).filter(p => p.academicYear === systemSettings.currentAcademicYear).reduce((sum, p) => sum + p.amount, 0);
            // Assuming each enrolled semester has a fee of systemSettings.studentCouncilFee
            const enrolledSemestersForYear = (student.feeEnrollments || []).filter(fe => fe.enrolled && fe.academicYear === systemSettings.currentAcademicYear).length;
            const expectedFeeForEnrolledSemesters = enrolledSemestersForYear * systemSettings.studentCouncilFee;

            return {
                firstname: student.firstname,
                lastname: student.lastname,
                email: student.email,
                studentnumber: student.studentnumber,
                course: student.course,
                yearlevel: student.yearlevel,
                totalPaidOverall: totalPaidOverall,
                '1stSemesterStatus': getSemesterPaymentStatus(student, '1st Semester', systemSettings.currentAcademicYear),
                '2ndSemesterStatus': getSemesterPaymentStatus(student, '2nd Semester', systemSettings.currentAcademicYear),
                'SummerSemesterStatus': getSemesterPaymentStatus(student, 'Summer', systemSettings.currentAcademicYear), // Added Summer Semester Status
            };
        });

        const paginatedDetails = feeDetails.slice(startIndex, endIndex);

        res.status(200).json({
            totalItems: feeDetails.length,
            totalPages: Math.max(1, Math.ceil(feeDetails.length / limit)),
            currentPage: page,
            students: paginatedDetails
        });
    } catch (error) {
        console.error('Error fetching student fee list:', error);
        res.status(500).json({ message: 'Server error fetching student fee list.', error: error.message });
    }
});

// Helper function to determine payment status for a specific semester and academic year
function getSemesterPaymentStatus(student, semester, academicYear) {
    // Check if the student is even enrolled for this semester's fee tracking
    const isEnrolledForSemester = (student.feeEnrollments || []).some(fe =>
        fe.semester === semester && fe.academicYear === academicYear && fe.enrolled
    );
    
    // Check for pending payments for this semester first
    const hasPendingPayment = pendingPayments.some(p =>
        p.email === student.email && p.semester === semester && p.academicYear === academicYear
    );
    if (hasPendingPayment) return 'Pending';

    if (!isEnrolledForSemester) {
        return 'Not Enrolled'; // Student is not being tracked for this semester's fee
    }

    const semesterPayments = (student.payments || []).filter(p =>
        p.semester === semester && p.academicYear === academicYear // Filter by academicYear
    );
    const totalPaidForSemester = semesterPayments.reduce((sum, p) => sum + p.amount, 0); // Removed redundant filter

    if (totalPaidForSemester >= systemSettings.studentCouncilFee) {
        return 'Paid';
    } else if (totalPaidForSemester > 0) {
        return 'Partial';
    } else {
        return 'Unpaid';
    }
}

// GET /api/fees/search-students - Endpoint to search students for masterlist entry
app.get('/api/fees/search-students', (req, res) => {
    const searchTerm = (req.query.searchTerm || '').toLowerCase();

    let filteredStudents = users.filter(u => u.role === 'student');

    if (searchTerm) {
        filteredStudents = filteredStudents.filter(student => {
            const fullName = `${student.firstname || ''} ${student.lastname || ''}`.toLowerCase();
            const studentNumber = (student.studentnumber || '').toLowerCase();
            const program = (student.course || '').toLowerCase(); // 'course' maps to 'program'
            const yearLevel = (student.yearlevel || '').toLowerCase(); // 'yearlevel' maps to 'level'

            return fullName.includes(searchTerm) ||
                   studentNumber.includes(searchTerm) ||
                   program.includes(searchTerm) ||
                   yearLevel.includes(searchTerm);
        });
    }

    const studentResults = filteredStudents.map(student => ({
        name: `${student.firstname} ${student.lastname}`,
        studentId: student.studentnumber,
        program: student.course,
        level: student.yearlevel,
        email: student.email,
        '1stSemesterStatus': getSemesterPaymentStatus(student, '1st Semester', systemSettings.currentAcademicYear),
        '2ndSemesterStatus': getSemesterPaymentStatus(student, '2nd Semester', systemSettings.currentAcademicYear)
    }));

    res.status(200).json(studentResults);
});

// POST /api/fees/masterlist-entry - Endpoint to add/update a student's fee status for a semester
app.post('/api/fees/masterlist-entry', (req, res) => {
    const { email, semester, status, entryDate, receiptNumber } = req.body;
    const currentAcademicYear = systemSettings.currentAcademicYear;

    if (!email || !semester || !status) {
        return res.status(400).json({ message: 'Email, semester, and status are required.' });
    }

    const user = users.find(u => u.email === email && u.role === 'student');
    if (!user) {
        return res.status(404).json({ message: 'User not found or is not a student.' });
    }
    
    user.feeEnrollments = user.feeEnrollments || [];
    const existingEnrollmentIndex = user.feeEnrollments.findIndex(fe =>
        fe.semester === semester && fe.academicYear === currentAcademicYear
    );

    if (existingEnrollmentIndex === -1) {
        // If not already enrolled for this semester, add them
        user.feeEnrollments.push({ semester, academicYear: currentAcademicYear, enrolled: true });
    } else {
        // Ensure they are marked as enrolled if they weren't for some reason
        user.feeEnrollments[existingEnrollmentIndex].enrolled = true;
    }
    
    if (status === 'Paid') {
        if (!entryDate || !receiptNumber) {
            return res.status(400).json({ message: 'Entry date and receipt number are required for paid status.' });
        }
        
        // Check for duplicate receipt number for this user and semester
        const isDuplicatePayment = (user.payments || []).some(p =>
            p.receiptNumber === receiptNumber && p.semester === semester && p.academicYear === currentAcademicYear
        );
        if (isDuplicatePayment) {
            return res.status(409).json({ message: `A payment with receipt number ${receiptNumber} already exists for this user, semester, and academic year.` });
        }

        user.payments.push({ amount: systemSettings.studentCouncilFee, entryDate, receiptNumber, semester, academicYear, notes: 'Full payment via masterlist entry' });
    }
    // If status is 'Unpaid', we just ensure they are enrolled, no payment record is created.

    res.status(200).json({ message: `Student ${user.firstname} ${user.lastname} fee status for ${semester} ${currentAcademicYear} updated to ${status}.` });
}); // Note: academicYear in message is still undefined here, should use currentAcademicYear

// POST /api/fees/payment - Endpoint to add a payment for a student
// Accepts multipart/form-data so students can upload a payment receipt image
app.post('/api/fees/payment', upload.single('receiptImage'), (req, res) => {
    const currentAcademicYear = systemSettings.currentAcademicYear;
    const { email, amount, notes, semester, entryDate, receiptNumber } = req.body;

    if (!email || !amount || !semester || !entryDate || !receiptNumber) {
        return res.status(400).json({ message: 'All fields are required.' });
    }

    const paymentAmount = parseFloat(amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
        return res.status(400).json({ message: 'Invalid payment amount. Must be a positive number.' });
    }
    
    // Check for duplicate receipt number across all users (for uniqueness)
    const isDuplicateReceipt = users.some(u => u.payments && u.payments.some(p => p.receiptNumber === receiptNumber))
        || pendingPayments.some(p => p.receiptNumber === receiptNumber);

    if (isDuplicateReceipt) {
        return res.status(409).json({ message: `Receipt Number ${receiptNumber} has already been used.` });
    }

    const user = users.find(u => u.email === email);

    if (!user || user.role !== 'student') {
        return res.status(404).json({ message: 'Payments can only be recorded for users with the "student" role.' });
    }
    if (!systemSettings.acceptOnlinePayments) {
        return res.status(403).json({ message: 'Online payments are currently disabled.' });
    }
    
    // Ensure student is enrolled for this semester if not already
    user.feeEnrollments = user.feeEnrollments || [];
    if (!user.feeEnrollments.some(fe => fe.semester === semester && fe.academicYear === currentAcademicYear)) {
        user.feeEnrollments.push({ semester, academicYear: currentAcademicYear, enrolled: true });
    }

    // Add to pending payments instead of directly to user's payments
    pendingPayments.push({
        amount: paymentAmount,
        entryDate: entryDate,
        receiptNumber: receiptNumber,
        semester: semester,
        academicYear: currentAcademicYear,
        notes: notes || '',
        receiptImage: req.file ? `/${UPLOADS_DIR}/${req.file.filename}` : '',
        email: user.email, // Store user email for reference
        studentName: `${user.firstname} ${user.lastname}` // Store name for easy display
    });
    savePendingPayments();
    res.status(200).json({ message: 'Your payment has been submitted for verification. Please wait for an admin to approve it.' });
});

// DELETE /api/fees/payment/:email/:receiptNumber - Endpoint to delete a payment
app.delete('/api/fees/payment/:email/:receiptNumber', (req, res) => {
    const { email, receiptNumber } = req.params;
    const user = users.find(u => u.email === email);

    if (!user) {
        return res.status(404).json({ message: 'User not found.' });
    }

    user.payments = user.payments || [];
    const paymentIndex = user.payments.findIndex(p => p.receiptNumber === receiptNumber);

    if (paymentIndex > -1) {
        user.payments.splice(paymentIndex, 1);
        saveUserData();
        console.log(`Payment with receipt ${receiptNumber} for user ${email} deleted.`);
        res.status(200).json({ message: 'Payment deleted successfully.' });
    } else {
        res.status(404).json({ message: 'Payment not found.' });
    }
});

// PUT /api/fees/payment/:email/:receiptNumber - Endpoint to update a payment
app.put('/api/fees/payment/:email/:receiptNumber', (req, res) => {
    const { email, receiptNumber } = req.params;
    const { amount, notes, semester, entryDate } = req.body;

    if (!amount || !semester || !entryDate) {
        return res.status(400).json({ message: 'Amount, semester, and entry date are required for update.' });
    }

    const user = users.find(u => u.email === email);
    if (!user) {
        return res.status(404).json({ message: 'User not found.' });
    }

    const payment = (user.payments || []).find(p => p.receiptNumber === receiptNumber);
    if (!payment) {
        return res.status(404).json({ message: `Payment with receipt number ${receiptNumber} not found.` });
    }

    // Update payment details
    payment.amount = parseFloat(amount);
    payment.notes = notes || '';
    payment.semester = semester;
    payment.entryDate = entryDate;
    saveUserData();

    console.log(`Payment with receipt ${receiptNumber} for user ${email} updated.`);
    res.status(200).json({ message: 'Payment updated successfully.' });
});

// GET /api/fees/pending-payments - New endpoint for admins to get all pending payments
app.get('/api/fees/pending-payments', (req, res) => {
    // In a real app, add admin authentication here
    res.status(200).json(pendingPayments);
});

// POST /api/fees/approve-payment - New endpoint for admins to approve a payment
app.post('/api/fees/approve-payment', (req, res) => {
    const { receiptNumber } = req.body;
    if (!receiptNumber) {
        return res.status(400).json({ message: 'Receipt number is required.' });
    }

    const paymentIndex = pendingPayments.findIndex(p => p.receiptNumber === receiptNumber);
    if (paymentIndex === -1) {
        return res.status(404).json({ message: 'Pending payment not found.' });
    }

    const paymentToApprove = pendingPayments[paymentIndex];
    const user = users.find(u => u.email === paymentToApprove.email);

    if (!user) {
        return res.status(404).json({ message: `User ${paymentToApprove.email} not found.` });
    }

    // Add the payment to the user's official payment list
    user.payments = user.payments || [];
    user.payments.push(paymentToApprove);

    // Remove from pending list
    pendingPayments.splice(paymentIndex, 1);

    saveUserData();
    savePendingPayments();

    // Create a notification for the student
    const approvalNotification = {
        id: nextNotificationId++,
        type: 'payment_approved',
        title: 'Payment Approved',
        message: `Your payment of ₱${paymentToApprove.amount.toLocaleString()} for the ${paymentToApprove.semester} has been approved.`,
        createdAt: new Date().toISOString(),
        readBy: []
    };
    notifications.push(approvalNotification);
    saveNotifications();

    res.status(200).json({ message: `Payment with receipt ${receiptNumber} has been approved.` });
});

// POST /api/fees/reject-payment - New endpoint for admins to reject a payment
app.post('/api/fees/reject-payment', (req, res) => {
    const { receiptNumber } = req.body;
    if (!receiptNumber) {
        return res.status(400).json({ message: 'Receipt number is required.' });
    }

    const paymentIndex = pendingPayments.findIndex(p => p.receiptNumber === receiptNumber);
    if (paymentIndex === -1) {
        return res.status(404).json({ message: 'Pending payment not found.' });
    }

    // Just remove it from the pending list.
    pendingPayments.splice(paymentIndex, 1);
    savePendingPayments();

    // Create a notification for the student
    const rejectionNotification = {
        id: nextNotificationId++,
        type: 'payment_rejected',
        title: 'Payment Rejected',
        message: `Your payment with receipt number ${receiptNumber} has been rejected. Please contact an admin for details.`,
        createdAt: new Date().toISOString(),
        readBy: []
    };
    notifications.push(rejectionNotification);
    saveNotifications();

    res.status(200).json({ message: `Payment with receipt ${receiptNumber} has been rejected.` });
});

// GET /api/fees/history/:email - Endpoint to get payment history for a student
app.get('/api/fees/history/:email', (req, res) => {
    const { email } = req.params;

    const user = users.find(u => u.email === email);

    if (!user || user.role !== 'student') {
        return res.status(404).json({ message: 'Payment history is only available for students.' });
    }

    // Combine approved payments with pending payments for this user
    const userPendingPayments = pendingPayments
        .filter(p => p.email === email)
        .map(p => ({ ...p, status: 'Pending' }));

    // Sort approved payments by most recent first.
    const paymentHistory = (user.payments || []).map(p => ({...p, status: 'Paid'})).concat(userPendingPayments).sort((a, b) => new Date(b.entryDate) - new Date(a.entryDate));

    // Calculate fee status for the student for the current academic year
    const currentAcademicYear = systemSettings.currentAcademicYear;
    const totalPaidOverall = (user.payments || [])
        .filter(p => p.academicYear === currentAcademicYear)
        .reduce((sum, p) => sum + p.amount, 0);

    // Determine expected fee based on enrolled semesters for the current academic year
    const enrolledSemestersForYear = (user.feeEnrollments || [])
        .filter(fe => fe.enrolled && fe.academicYear === currentAcademicYear)
        .length;
    const expectedFee = enrolledSemestersForYear * systemSettings.studentCouncilFee;

    const feeStatus = {
        totalPaid: totalPaidOverall,
        expectedFee: expectedFee,
        '1stSemesterStatus': getSemesterPaymentStatus(user, '1st Semester', currentAcademicYear),
        '2ndSemesterStatus': getSemesterPaymentStatus(user, '2nd Semester', currentAcademicYear),
        'SummerSemesterStatus': getSemesterPaymentStatus(user, 'Summer', currentAcademicYear)
    };


    res.status(200).json({
        paymentHistory: paymentHistory,
        feeStatus: feeStatus
    });
});

// POST /api/fees/import - Endpoint to import payments from Excel/CSV (Currently not used in frontend, but kept for potential future use)
app.post('/api/fees/import', upload.single('paymentFile'), async (req, res) => { // academicYear can be passed in req.body
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded.' });
    }
    const academicYear = req.body.academicYear || systemSettings.currentAcademicYear;

    try {
        const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const paymentsData = XLSX.utils.sheet_to_json(worksheet);

        let successCount = 0;
        let errorCount = 0;
        const errors = [];

        for (const row of paymentsData) {
            // Expected column headers in the Excel file
            const {
                'Student Email': email,
                'Amount Paid': amount,
                'Receipt Number': receiptNumber,
                'Semester': semester,
                'Payment Date': entryDate,
                'Notes': notes
            } = row;

            // Basic validation
            if (!email || amount === undefined || amount === null || !receiptNumber || !semester || !entryDate) {
                errors.push(`Skipping row due to missing data (email, amount, receipt, semester, or date): ${JSON.stringify(row)}`);
                errorCount++;
                continue;
            }

            const user = users.find(u => u.email === email && u.role === 'student');
            if (!user) {
                errors.push(`User not found or is not a student for email: ${email}`);
                errorCount++;
                continue;
            }

            const paymentAmount = parseFloat(amount);
            if (isNaN(paymentAmount) || paymentAmount <= 0) {
                errors.push(`Invalid amount for user ${email}: ${amount}`);
                errorCount++;
                continue;
            }

            // Ensure receipt number is a string and matches format
            const receiptNumStr = String(receiptNumber);
            if (!/^\d{6}$/.test(receiptNumStr)) {
                errors.push(`Invalid receipt number format for user ${email}: ${receiptNumStr}. Must be 6 digits.`);
                errorCount++;
                continue;
            }

            // Check for duplicate payment (same receipt number for same user and semester)
            const isDuplicatePayment = (user.payments || []).some(p =>
                p.receiptNumber === receiptNumStr && p.semester === semester && p.academicYear === academicYear
            );
            if (isDuplicatePayment) {
                errors.push(`Duplicate payment (receipt ${receiptNumStr}) for user ${email} in ${semester} ${academicYear}.`);
                errorCount++;
                continue;
            }

            user.payments = user.payments || [];
            user.feeEnrollments = user.feeEnrollments || [];
            if (!user.feeEnrollments.some(fe => fe.semester === semester && fe.academicYear === academicYear)) {
                user.feeEnrollments.push({ semester, academicYear: academicYear, enrolled: true });
            }

            user.payments.push({
                amount: paymentAmount,
                entryDate: new Date(entryDate).toISOString().split('T')[0], // Ensure YYYY-MM-DD format
                receiptNumber: receiptNumStr,
                semester: semester,
                academicYear: academicYear,
                notes: notes || 'Imported payment'
            });
            successCount++;
        }

        res.status(200).json({
            message: `Import complete. ${successCount} payments successfully processed, ${errorCount} errors.`,
            errors: errors
        });

    } catch (error) {
        console.error('Error importing payments:', error);
        res.status(500).json({ message: 'Server error during import.', error: error.message });
    } finally {
        // Clean up the uploaded file
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path); // Delete the temporary file
        }
    }
});

// GET /api/fees/export - Endpoint to export fee data to Excel
app.get('/api/fees/export', (req, res) => {
    const academicYear = req.query.academicYear || systemSettings.currentAcademicYear;
    const studentUsers = users.filter(u => u.role === 'student');
    
    const exportData = studentUsers.map(student => {
        const totalPaidOverall = (student.payments || []).reduce((sum, p) => sum + p.amount, 0);
        const expectedFeeForEnrolledSemesters = (student.feeEnrollments || []).filter(fe => fe.enrolled && fe.academicYear === academicYear).length * systemSettings.studentCouncilFee;

        return {
            'Student Name': `${student.firstname} ${student.lastname}`,
            'Student Number': student.studentnumber || 'N/A',
            'Email': student.email,
            'Course': student.course ? student.course.toUpperCase() : 'N/A',
            'Year Level': student.yearlevel || 'N/A',
            '1st Semester Status': getSemesterPaymentStatus(student, '1st Semester', academicYear),
            '2nd Semester Status': getSemesterPaymentStatus(student, '2nd Semester', academicYear),
            'Summer Semester Status': getSemesterPaymentStatus(student, 'Summer', academicYear),
            'Total Paid': totalPaidOverall,
            // Removed 'Academic Year' field from export
        };
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Student Fees');
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });

    res.setHeader('Content-Disposition', `attachment; filename="all_student_fees_export.xlsx"`); // Changed filename
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
});

// --- System Settings API Endpoints ---
// GET /api/settings
app.get('/api/settings', (req, res) => {
    res.status(200).json(systemSettings);
});

// PUT /api/settings
app.put('/api/settings', (req, res) => {
    const { currentAcademicYear, studentCouncilFee, acceptOnlinePayments } = req.body;
    
    if (currentAcademicYear !== undefined) {
        systemSettings.currentAcademicYear = currentAcademicYear;
    }
    if (acceptOnlinePayments !== undefined) {
        systemSettings.acceptOnlinePayments = !!acceptOnlinePayments; // Convert to boolean
    }
    if (studentCouncilFee !== undefined) {
        const fee = parseFloat(studentCouncilFee);
        if (isNaN(fee) || fee <= 0) {
            return res.status(400).json({ message: 'Invalid student council fee. Must be a positive number.' });
        }
        systemSettings.studentCouncilFee = fee;
    }

    saveSystemSettings();
    res.status(200).json({ message: 'Settings updated successfully.', settings: systemSettings });
});

// GET /api/fees/next-receipt-number - Endpoint to get the next available receipt number
app.get('/api/fees/next-receipt-number', (req, res) => {
    // In a real system, this would query the database for the max receipt number and increment.
    // For in-memory, we use a simple counter.
    const currentMaxReceipt = users.reduce((max, user) => {
        return Math.max(max, ...(user.payments || []).map(p => parseInt(p.receiptNumber, 10) || 0));
    }, 0);
    res.status(200).json({ nextReceiptNumber: String(currentMaxReceipt + 1).padStart(6, '0') });
});

// PUT /api/users/:email - Endpoint to update a user
app.put('/api/users/:email', async (req, res) => {
    // In a real app, you'd add admin authentication here.
    const emailToUpdate = req.params.email;
    const { firstname, lastname, middlename, studentnumber, course, yearlevel, gender, dob, role, password, section } = req.body;

    const user = users.find(user => user.email === emailToUpdate);

    if (!user) {
        return res.status(404).json({ message: 'User not found.' });
    }

    // Prevent self-demotion: an admin cannot change their own role.
    // In a real app, you'd check against the logged-in admin's email.
    if (user.role === 'admin' && role && user.role !== role) {
        // For this simulation, we'll assume the main admin is scitechsc@ceu.edu.ph
        if (user.email === 'scitechsc@ceu.edu.ph') {
            return res.status(403).json({ message: 'Cannot change the role of the primary admin account.' });
        }
    }

    // Update user details
    if (firstname) user.firstname = firstname.toUpperCase();
    if (lastname) user.lastname = lastname.toUpperCase();
    if (middlename) user.middlename = middlename.toUpperCase();
    if (studentnumber) user.studentnumber = studentnumber.toUpperCase();
    if (course) user.course = course;
    if (yearlevel) user.yearlevel = yearlevel;
    if (gender) user.gender = gender;
    if (dob) user.dob = dob;
    if (section) user.section = section.toUpperCase();
    if (role) {
        user.role = role;
        if (role !== 'student') user.feeEnrollments = [];
    }

    // If a new password is provided, hash and update it
    if (password) {
        const saltRounds = 10;
        user.passwordHash = await bcrypt.hash(password, saltRounds);
    }

    console.log(`User with email ${emailToUpdate} has been updated.`);
    saveUserData();
    res.status(200).json({ message: 'User updated successfully.' });
});

// POST /api/users/create - Endpoint for an admin to create a new user
app.post('/api/users/create', async (req, res) => {
    try {
        const { firstname, lastname, middlename, email, password, role, studentnumber, course, yearlevel, gender, dob, section } = req.body;

        // Basic validation
        if (!firstname || !lastname || !email || !password || !role) {
            return res.status(400).json({ message: 'All required fields must be filled.' });
        }

        // Check if user already exists
        if (users.find(user => user.email.toLowerCase() === email.toLowerCase())) {
            return res.status(409).json({ message: 'A user with this email already exists.' });
        }

        // Hash the password
        const saltRounds = 10; // Consider making this configurable
        const passwordHash = await bcrypt.hash(password, saltRounds); // Await the hash operation

        // Create new user object
        const newUser = { ...req.body, passwordHash, lastSeen: null, payments: [], feeEnrollments: [] };
        delete newUser.password; // Do not store plain password

        // Only students participate in council-fee tracking.
        const currentAcademicYear = systemSettings.currentAcademicYear;
        newUser.studentnumber = req.body.studentnumber || null;
        newUser.feeEnrollments = role === 'student' ? [
            { semester: '1st Semester', academicYear: currentAcademicYear, enrolled: true }, // Default enrollment
            { semester: '2nd Semester', academicYear: currentAcademicYear, enrolled: true }, // Default enrollment
            { semester: 'Summer', academicYear: currentAcademicYear, enrolled: true } // Default enrollment
        ] : [];
        
        // Other student details
        newUser.course = req.body.course || null;
        newUser.yearlevel = req.body.yearlevel || null;
        newUser.section = req.body.section ? req.body.section.toUpperCase() : null;
        users.push(newUser);
        console.log('Admin created a new user:', { email: newUser.email, role: newUser.role });
        saveUserData();

        res.status(201).json({ message: 'User created successfully!' });
    } catch (error) {
        console.error('Create User Error:', error);
        res.status(500).json({ message: 'Server error during user creation.' });
    }
});

// --- API Endpoints ---

// REGISTRATION ENDPOINT (/api/register)
app.post('/api/register', async (req, res) => {
    try {
        let { firstname, lastname, email, password, studentnumber, course, yearlevel, gender, dob, middlename, section } = req.body;

        // Basic validation
        if (!firstname || !lastname || !email || !password) {
            return res.status(400).json({ message: 'All fields are required.' });
        }

        // Check if user already exists
        if (users.find(user => user.email === email)) {
            return res.status(400).json({ message: 'User with this email already exists.' });
        }

        // Convert relevant fields to uppercase
        firstname = firstname.toUpperCase();
        lastname = lastname.toUpperCase();
        if (studentnumber) studentnumber = studentnumber.toUpperCase();
        if (course) course = course.toUpperCase();
        if (middlename) middlename = middlename.toUpperCase();
        if (section) section = section.toUpperCase();

        // Hash the password for security
        const saltRounds = 10;
        const passwordHash = await bcrypt.hash(password, saltRounds);

        // Create new user object
        const currentAcademicYear = systemSettings.currentAcademicYear;
        const newUser = { // Explicitly assign properties
            firstname, lastname, email,
            studentnumber: studentnumber || null, // Use uppercased studentnumber
            course: course || null,               // Use uppercased course
            yearlevel: yearlevel || null,
            gender: gender || null,
            dob: dob || null,
            middlename: middlename || null,       // Use uppercased middlename
            section: section || null,
            // System-managed properties
            passwordHash,
            role: 'student',
            lastSeen: null,
            payments: [], // Initialize payments array
            feeEnrollments: [
                { semester: '1st Semester', academicYear: currentAcademicYear, enrolled: true },
                { semester: '2nd Semester', academicYear: currentAcademicYear, enrolled: true },
                { semester: 'Summer', academicYear: currentAcademicYear, enrolled: true } // Include Summer semester
            ]
        };

        // Save the new user to our in-memory array
        users.push(newUser);
        console.log('New user registered:', { email: newUser.email, role: newUser.role });
        console.log('Total users:', users.length);
        saveUserData();

        res.status(201).json({ message: 'Registration successful! You can now log in.' });

    } catch (error) {
        console.error('Registration Error:', error);
        res.status(500).json({ message: 'Server error during registration.' });
    }
});

// LOGIN ENDPOINT (/api/login)
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Normalize email to lowercase for case-insensitive comparison
        const normalizedEmail = email.toLowerCase();

        // Find the user by email
        const user = users.find(u => u.email.toLowerCase() === normalizedEmail);
        if (!user) {
            console.log(`Login failed: No user found with email '${email}'`);
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        // Compare the provided password with the stored hashed password
        const isMatch = await bcrypt.compare(password, user.passwordHash);
        if (!isMatch) {
            console.log(`Login failed: Incorrect password for user '${email}'`);
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        // Update lastSeen timestamp on successful login
        user.lastSeen = Date.now();
        console.log(`User '${user.email}' logged in. lastSeen updated.`);

        // Get permissions for the user's role
        const userPermissions = rolesAndPermissions[user.role] ? rolesAndPermissions[user.role].permissions : {};

        // Login successful, send back the user's role and name
        res.status(200).json({
            message: 'Login successful!',
            role: user.role,
            firstname: user.firstname,
            email: user.email, // Send email back to store in session storage
            permissions: userPermissions
        });

    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: 'Server error during login.' });
    }
});

// LOGOUT ENDPOINT (/api/logout)
app.post('/api/logout', (req, res) => {
    try {
        const { email } = req.body;
        const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

        if (user) {
            user.lastSeen = null; // Mark user as logged out
            console.log(`User '${user.email}' logged out. lastSeen set to null.`);
            res.status(200).json({ message: 'Logout successful.' });
        } else {
            // If user not found, still send success as client-side logout will proceed
            res.status(200).json({ message: 'User not found, but client-side logout initiated.' });
        }
    } catch (error) {
        console.error('Logout Error:', error);
        res.status(500).json({ message: 'Server error during logout.' });
    }
});

// =====================================================================
// --- PAYMENT QR CODE API ENDPOINTS ---
// =====================================================================

// GET /api/payment/qr-codes — Returns current QR code paths
app.get('/api/payment/qr-codes', (req, res) => {
    res.status(200).json(qrCodes);
});

// POST /api/payment/qr-codes/gcash — Upload/replace GCash QR
app.post('/api/payment/qr-codes/gcash', upload.single('qrCode'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded.' });
    }
    qrCodes.gcash = `/${UPLOADS_DIR}/${req.file.filename}`;
    saveQRCodes();
    res.status(200).json({ message: 'GCash QR code updated successfully.', path: qrCodes.gcash });
});

// POST /api/payment/qr-codes/bank — Upload/replace Bank QR
app.post('/api/payment/qr-codes/bank', upload.single('qrCode'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded.' });
    }
    qrCodes.bank = `/${UPLOADS_DIR}/${req.file.filename}`;
    saveQRCodes();
    res.status(200).json({ message: 'Bank QR code updated successfully.', path: qrCodes.bank });
});

// =====================================================================
// --- SOCIAL LINKS API ENDPOINTS ---
// =====================================================================

// GET /api/settings/social-links — Returns social media links
app.get('/api/settings/social-links', (req, res) => {
    res.status(200).json(socialLinks);
});

// PUT /api/settings/social-links — Update social media links
app.put('/api/settings/social-links', (req, res) => {
    const { facebook, instagram, tiktok } = req.body;
    socialLinks.facebook = (facebook || '').trim();
    socialLinks.instagram = (instagram || '').trim();
    socialLinks.tiktok = (tiktok || '').trim();
    saveSocialLinks();
    res.status(200).json({ message: 'Social links updated successfully.', socialLinks });
});

// =====================================================================
// --- NOTIFICATION API ENDPOINTS ---
// =====================================================================

// GET /api/notifications — Get notifications for a user (newest first)
app.get('/api/notifications', (req, res) => {
    const { email } = req.query;
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    const userNotifications = notifications
        .map(n => ({
            ...n,
            isRead: (n.readBy || []).includes(email)
        }))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.status(200).json(userNotifications);
});

// GET /api/notifications/unread-count — Count unread notifications for a user
app.get('/api/notifications/unread-count', (req, res) => {
    const { email } = req.query;
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    const unreadCount = notifications.filter(n => !(n.readBy || []).includes(email)).length;
    res.status(200).json({ unreadCount });
});

// PUT /api/notifications/:id/read — Mark a single notification as read
app.put('/api/notifications/:id/read', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    const notification = notifications.find(n => n.id === id);
    if (!notification) return res.status(404).json({ message: 'Notification not found.' });

    notification.readBy = notification.readBy || [];
    if (!notification.readBy.includes(email)) {
        notification.readBy.push(email);
        saveNotifications();
    }
    res.status(200).json({ message: 'Notification marked as read.' });
});

// PUT /api/notifications/read-all — Mark all notifications as read for a user
app.put('/api/notifications/read-all', (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    notifications.forEach(n => {
        n.readBy = n.readBy || [];
        if (!n.readBy.includes(email)) {
            n.readBy.push(email);
        }
    });
    saveNotifications();
    res.status(200).json({ message: 'All notifications marked as read.' });
});

// POST /api/notifications — Admin creates a broadcast notification
app.post('/api/notifications', (req, res) => {
    const { title, message, type } = req.body;
    if (!title || !message) {
        return res.status(400).json({ message: 'Title and message are required.' });
    }
    const newNotification = {
        id: nextNotificationId++,
        type: type || 'system',
        title,
        message,
        createdAt: new Date().toISOString(),
        readBy: []
    };
    notifications.push(newNotification);
    saveNotifications();
    res.status(201).json({ message: 'Notification created.', notification: newNotification });
});

// DELETE /api/notifications/:id — Admin deletes a notification
app.delete('/api/notifications/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const index = notifications.findIndex(n => n.id === id);
    if (index === -1) return res.status(404).json({ message: 'Notification not found.' });
    notifications.splice(index, 1);
    saveNotifications();
    res.status(200).json({ message: 'Notification deleted.' });
});

// --- Root Route ---
// Explicitly serve index.html for the root URL ('/')
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// --- Static File Serving ---
// This should come AFTER your specific routes so they don't get overridden.
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(__dirname));

// --- Start the Server ---
app.listen(PORT, () => {
    console.log(`✅ Server is running!`);
    console.log(`   Please open your browser and go to http://localhost:${PORT}`);
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`❌ ERROR: Port ${PORT} is already in use.`);
        console.error(`   Please close any other application using this port and try again.`);
    } else {
        console.error('❌ An error occurred during server startup:', err);
    }
});
