import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add a request interceptor to include the auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Add a response interceptor to handle token expiration
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Token expired or invalid - clear storage and redirect to login
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            // Only redirect if not already on login page
            if (!window.location.pathname.includes('/login')) {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export const authService = {
    login: (email, password) => api.post('/auth/login', { email, password }),
    register: (userData) => api.post('/auth/register', userData),
    getProfile: () => api.get('/auth/profile'),
};

export const patientService = {
    getAll: () => api.get('/patients'),
    getById: (id) => api.get(`/patients/${id}`),
    create: (patientData) => api.post('/patients', patientData),
    update: (id, patientData) => api.put(`/patients/${id}`, patientData),
};

export const appointmentService = {
    getAll: () => api.get('/appointments'),
    create: (appointmentData) => api.post('/appointments', appointmentData),
    update: (id, appointmentData) => api.put(`/appointments/${id}`, appointmentData),
    delete: (id) => api.delete(`/appointments/${id}`),
};

export const noteService = {
    getAll: () => api.get('/notes'),
    getById: (id) => api.get(`/notes/${id}`),
    getByPatientId: (patientId) => api.get(`/notes/patient/${patientId}`),
    create: (noteData) => api.post('/notes', noteData),
    update: (id, noteData) => api.put(`/notes/${id}`, noteData),
    getTemplates: () => api.get('/notes/templates'),
    createTemplate: (templateData) => api.post('/notes/templates', templateData),
};

export const recordingService = {
    getAll: () => api.get('/recordings'),
    getById: (id) => api.get(`/recordings/${id}`),
    upload: (recordingData) => api.post('/recordings/upload', recordingData),
    generateClinicalSummary: (data) => api.post('/recordings/clinical-summary', data),
    saveDiagnosis: (diagnosisData) => api.post('/recordings/save-diagnosis', diagnosisData),
    getDSM5History: (patientId) => api.get(`/recordings/dsm5-history/${patientId}`),
};

export const dsm5Service = {
    getDisorders: (params) => api.get('/dsm5/disorders', { params }),
    getDisorderByCode: (code) => api.get(`/dsm5/disorders/${code}`),
    getBookmarks: () => api.get('/dsm5/bookmarks'),
    toggleBookmark: (disorderId) => api.post('/dsm5/bookmarks', { disorder_id: disorderId }),
};

export const analyticsService = {
    getStats: (range) => api.get('/analytics/stats', { params: { range } }),
};

export const activityService = {
    getLogs: () => api.get('/activity'),
};

export const clinicalService = {
    getHistory: (patientId) => api.get(`/clinical/history/${patientId}`),
    getMedications: (patientId) => api.get(`/clinical/medications/${patientId}`),
    getDiagnoses: (patientId) => api.get(`/clinical/diagnoses/${patientId}`),
    getTreatmentPlans: (patientId) => api.get(`/clinical/treatment-plans/${patientId}`),
};

// Clinical Summary Service - AI-generated clinical analysis persistence
export const clinicalSummaryService = {
    // Get all summaries (paginated)
    getAll: (page = 1, limit = 20, status = null) => {
        const params = new URLSearchParams({ page, limit });
        if (status) params.append('status', status);
        return api.get(`/clinical-summaries?${params.toString()}`);
    },

    // Get summaries for a specific patient
    getByPatient: (patientId) => api.get(`/clinical-summaries/patient/${patientId}`),

    // Get single summary by ID
    getById: (id) => api.get(`/clinical-summaries/${id}`),

    // Create new summary
    create: (data) => api.post('/clinical-summaries', data),

    // Update summary status (Reviewed, Approved, etc.)
    updateStatus: (id, status) => api.patch(`/clinical-summaries/${id}/status`, { status }),

    // Link summary to a note
    linkToNote: (id, noteId) => api.patch(`/clinical-summaries/${id}/link-note`, { note_id: noteId }),

    // Delete a summary
    delete: (id) => api.delete(`/clinical-summaries/${id}`),

    // Get AI service status
    getServiceStatus: () => api.get('/clinical-summaries/service-status'),
};

export const settingsService = {
    get: () => api.get('/settings'),
    update: (settingsData) => api.patch('/settings', settingsData),
};

export default api;
