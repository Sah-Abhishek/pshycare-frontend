import React, { useState, useEffect, useCallback } from 'react'
import { patientService, clinicalService, noteService, clinicalSummaryService } from '../services/api'
import EditPatientModal from './modals/EditPatientModal'
import SessionDetailsModal from './modals/SessionDetailsModal'
import {
    ClipboardList,
    Pill,
    Search,
    BarChart3,
    Brain,
    BookOpen,
    AlertTriangle,
    TrendingUp,
    Building2,
    AlertCircle
} from 'lucide-react'

const PatientProfile = () => {
    const [activeTab, setActiveTab] = useState('medical-history')
    const [patient, setPatient] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)

    // Clinical states
    const [medicalConditions, setMedicalConditions] = useState([])
    const [allergies, setAllergies] = useState([])
    const [familyHistory, setFamilyHistory] = useState([])
    const [medications, setMedications] = useState([])
    const [diagnoses, setDiagnoses] = useState([])
    const [treatmentPlans, setTreatmentPlans] = useState([])
    const [sessions, setSessions] = useState([])
    const [clinicalSummaries, setClinicalSummaries] = useState([])
    const [isSessionDetailsOpen, setIsSessionDetailsOpen] = useState(false)
    const [selectedSession, setSelectedSession] = useState(null)

    const [patients, setPatients] = useState([])

    const fetchPatientAndData = useCallback(async (targetId = null) => {
        try {
            setLoading(true);
            setError(null);

            // Fetch patients first (public endpoint)
            const response = await patientService.getAll();
            if (response.data && response.data.length > 0) {
                setPatients(response.data);

                // If no targetId, use the first patient or the one already selected
                const p = targetId
                    ? response.data.find(pt => pt.id.toString() === targetId.toString())
                    : (patient || response.data[0]);

                if (p) {
                    setPatient(p);

                    // Fetch clinical data separately - don't let failures prevent patient display
                    try {
                        const [histRes, medRes, diagRes, treatRes, notesRes, summariesRes] = await Promise.all([
                            clinicalService.getHistory(p.id),
                            clinicalService.getMedications(p.id),
                            clinicalService.getDiagnoses(p.id),
                            clinicalService.getTreatmentPlans(p.id),
                            noteService.getByPatientId(p.id),
                            clinicalSummaryService.getByPatient(p.id).catch(() => ({ data: { summaries: [] } }))
                        ]);

                        // Map history to specific buckets
                        const history = histRes.data || [];
                        setMedicalConditions(history.filter(h => h.type === 'Condition').map(h => ({
                            name: h.name,
                            year: h.detail,
                            description: h.notes || ''
                        })));
                        setAllergies(history.filter(h => h.type === 'Allergy').map(h => ({
                            name: h.name,
                            reaction: h.detail
                        })));
                        setFamilyHistory(history.filter(h => h.type === 'FamilyHistory').map(h => ({
                            relation: h.detail,
                            condition: h.name
                        })));

                        setMedications(medRes.data || []);
                        setDiagnoses(diagRes.data || []);
                        setTreatmentPlans(treatRes.data || []);

                        // Set real notes as sessions
                        setSessions(notesRes.data || []);
                        // Set clinical summaries
                        setClinicalSummaries(summariesRes.data?.summaries || []);
                    } catch (clinicalErr) {
                        // Clinical data fetch failed (likely auth issue), but patient is still valid
                        console.error("Error fetching clinical data:", clinicalErr);
                        // Reset clinical data to empty arrays
                        setMedicalConditions([]);
                        setAllergies([]);
                        setFamilyHistory([]);
                        setMedications([]);
                        setDiagnoses([]);
                        setTreatmentPlans([]);
                        setSessions([]);
                        setClinicalSummaries([]);
                    }
                }
            }
        } catch (err) {
            console.error("Error fetching patients:", err);
            setError("Failed to load patient profile data");
        } finally {
            setLoading(false);
        }
    }, [patient]);

    useEffect(() => {
        fetchPatientAndData();
    }, []); // Only on mount

    const handlePatientChange = (e) => {
        fetchPatientAndData(e.target.value);
    };

    const handleViewSessionDetails = (session) => {
        setSelectedSession(session);
        setIsSessionDetailsOpen(true);
    };

    const tabs = [
        { id: 'medical-history', label: 'Medical History', icon: ClipboardList },
        { id: 'medications', label: 'Medications', icon: Pill },
        { id: 'diagnoses', label: 'Diagnoses', icon: Search },
        { id: 'treatment-plan', label: 'Treatment Plan', icon: BarChart3 }
    ]

    if (loading) return (
        <div className="flex-1 flex items-center justify-center bg-slate-50">
            <div className="text-center">
                <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-slate-500 font-medium">Loading patient profile...</p>
            </div>
        </div>
    );

    if (error || !patient) return (
        <div className="flex-1 flex items-center justify-center bg-slate-50">
            <div className="text-center p-8 bg-white rounded-2xl shadow-sm border border-slate-200">
                <div className="flex justify-center mb-4">
                    <Building2 className="w-12 h-12 text-slate-400" />
                </div>
                <h2 className="text-xl font-bold text-slate-800 mb-2">Patient Not Found</h2>
                <p className="text-slate-500 mb-6">{error || "No patient records are currently available."}</p>
                <button className="btn-primary" onClick={() => window.location.reload()}>Try Again</button>
            </div>
        </div>
    );

    return (
        <div className="flex-1 overflow-y-auto bg-slate-50">
            {/* Header with Patient Info */}
            <header className="bg-white border-b border-slate-200 px-8 py-6">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-sm font-bold text-primary-600 uppercase tracking-widest mb-1">Clinical Profile</h2>
                        <div className="flex items-center space-x-4">
                            <h1 className="text-3xl font-bold text-slate-800 font-display">Patient Records</h1>
                            <select
                                value={patient?.id || ''}
                                onChange={handlePatientChange}
                                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 outline-none focus:ring-2 focus:ring-primary-500/20"
                            >
                                {patients.map(p => (
                                    <option key={p.id} value={p.id}>{p.full_name}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-6">
                        {/* Patient Photo */}
                        <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                            {patient.full_name.split(' ').map(n => n[0]).join('')}
                        </div>

                        {/* Patient Details */}
                        <div>
                            <div className="flex items-center space-x-3">
                                <h1 className="text-3xl font-bold text-slate-800 font-display">{patient.full_name}</h1>
                                <span className="px-3 py-1 bg-green-100 text-green-700 text-sm font-semibold rounded-full">
                                    {patient.status}
                                </span>
                            </div>
                            <div className="flex items-center space-x-4 mt-2 text-slate-600">
                                <span className="flex items-center space-x-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                                    </svg>
                                    <span className="text-sm">PT-ID-{patient.id}</span>
                                </span>
                                <span className="flex items-center space-x-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    <span className="text-sm">{new Date().getFullYear() - new Date(patient.dob).getFullYear()} yrs</span>
                                </span>
                                <span className="flex items-center space-x-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                    </svg>
                                    <span className="text-sm">{patient.gender}</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center space-x-3">
                        <button
                            onClick={() => setIsEditModalOpen(true)}
                            className="px-4 py-2 bg-white border-2 border-primary-600 text-primary-600 rounded-lg font-semibold hover:bg-primary-50 transition-colors flex items-center space-x-2"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span>Edit Profile</span>
                        </button>
                        <button className="px-4 py-2 bg-white border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            <span>Schedule</span>
                        </button>
                        <button className="btn-primary flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                            </svg>
                            <span>Start Session</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Content */}
            <div className="px-8 py-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Content - Left Side (2/3) */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Tabs */}
                        <div className="bg-white rounded-xl border border-slate-200">
                            <div className="border-b border-slate-200">
                                <div className="flex space-x-1 p-2">
                                    {tabs.map(tab => (
                                        <button
                                            key={tab.id}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`flex items-center space-x-2 px-4 py-3 rounded-lg font-medium transition-colors ${activeTab === tab.id
                                                ? 'bg-primary-50 text-primary-700'
                                                : 'text-slate-600 hover:bg-slate-50'
                                                }`}
                                        >
                                            <tab.icon className="w-4 h-4" />
                                            <span>{tab.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Tab Content */}
                            <div className="p-6">
                                {activeTab === 'medical-history' && (
                                    <div className="space-y-6">
                                        {/* Past Medical Conditions */}
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-800 mb-4">Past Medical Conditions</h3>
                                            <div className="space-y-4">
                                                {medicalConditions.map((condition, index) => (
                                                    <div key={index} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                                                        <div className="flex items-start justify-between mb-2">
                                                            <h4 className="font-semibold text-slate-800">{condition.name}</h4>
                                                            <span className="text-sm text-slate-500">{condition.year}</span>
                                                        </div>
                                                        <p className="text-sm text-slate-600">{condition.description}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Allergies */}
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-800 mb-4">Allergies</h3>
                                            <div className="grid grid-cols-2 gap-4">
                                                {allergies.map((allergy, index) => (
                                                    <div key={index} className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                                                        <div className="flex items-start space-x-2">
                                                            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
                                                            <div>
                                                                <h4 className="font-semibold text-slate-800">{allergy.name}</h4>
                                                                <p className="text-sm text-slate-600 mt-1">{allergy.reaction}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Family History */}
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-800 mb-4">Family History</h3>
                                            <div className="space-y-3">
                                                {familyHistory.map((item, index) => (
                                                    <div key={index} className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
                                                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                                        </svg>
                                                        <div>
                                                            <span className="font-semibold text-slate-800">{item.relation}:</span>
                                                            <span className="text-slate-600 ml-2">{item.condition}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Session History */}
                                        <div>
                                            <div className="flex items-center justify-between mb-4">
                                                <h3 className="text-lg font-bold text-slate-800">Session History</h3>
                                                <span className="text-sm text-primary-600 font-medium">{sessions.length} sessions</span>
                                            </div>
                                            <div className="space-y-3">
                                                {sessions.length === 0 ? (
                                                    <div className="py-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                                                        No previous sessions recorded.
                                                    </div>
                                                ) : sessions.map((session, index) => (
                                                    <div key={index} className="p-4 bg-white border border-slate-200 rounded-lg hover:shadow-md transition-shadow">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center space-x-3">
                                                                <BookOpen className="w-6 h-6 text-primary-600" />
                                                                <div>
                                                                    <h4 className="font-semibold text-slate-800">
                                                                        {session.content.length > 40
                                                                            ? session.content.substring(0, 40) + '...'
                                                                            : 'Clinical Note'}
                                                                    </h4>
                                                                    <div className="flex items-center space-x-3 mt-1 text-sm text-slate-500">
                                                                        <span className="font-medium text-primary-600">{session.status}</span>
                                                                        <span>•</span>
                                                                        <span>{session.patient_name}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <div className="text-sm text-slate-600">
                                                                    {new Date(session.created_at).toLocaleDateString('en-IN', {
                                                                        day: 'numeric',
                                                                        month: 'short',
                                                                        year: 'numeric',
                                                                        timeZone: 'Asia/Kolkata'
                                                                    })}
                                                                </div>
                                                                <button
                                                                    onClick={() => handleViewSessionDetails(session)}
                                                                    className="text-xs text-primary-600 font-bold hover:text-primary-700 mt-1 flex items-center justify-end space-x-1"
                                                                >
                                                                    <span>View Details</span>
                                                                    <span>→</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* AI Clinical Summaries */}
                                        {clinicalSummaries.length > 0 && (
                                            <div className="mt-6">
                                                <div className="flex items-center justify-between mb-4">
                                                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                                        <Brain className="w-5 h-5 text-purple-600" />
                                                        AI Clinical Summaries
                                                    </h3>
                                                    <span className="text-sm text-purple-600 font-medium">{clinicalSummaries.length} summaries</span>
                                                </div>
                                                <div className="space-y-3">
                                                    {clinicalSummaries.slice(0, 3).map((summary, index) => (
                                                        <div key={index} className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex items-center space-x-3">
                                                                    <div className={`px-2 py-1 rounded text-xs font-bold ${
                                                                        summary.risk_level === 'High' ? 'bg-red-100 text-red-700' :
                                                                        summary.risk_level === 'Moderate' ? 'bg-yellow-100 text-yellow-700' :
                                                                        'bg-green-100 text-green-700'
                                                                    }`}>
                                                                        {summary.risk_level || 'Low'} Risk
                                                                    </div>
                                                                    <div>
                                                                        <h4 className="font-semibold text-slate-800 text-sm">
                                                                            {summary.primary_diagnosis_name || 'Clinical Assessment'}
                                                                        </h4>
                                                                        <p className="text-xs text-slate-500">
                                                                            {summary.primary_diagnosis_code && <span className="font-mono">{summary.primary_diagnosis_code} • </span>}
                                                                            {summary.analysis_type === 'ai-powered' ? 'AI-Powered' : 'Keyword-Based'} Analysis
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <div className="text-right">
                                                                    <div className="text-xs text-slate-500">
                                                                        {new Date(summary.created_at).toLocaleDateString('en-IN', {
                                                                            day: 'numeric',
                                                                            month: 'short',
                                                                            year: 'numeric',
                                                                            timeZone: 'Asia/Kolkata'
                                                                        })}
                                                                    </div>
                                                                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                                                                        summary.status === 'Approved' ? 'bg-green-100 text-green-600' :
                                                                        summary.status === 'Reviewed' ? 'bg-blue-100 text-blue-600' :
                                                                        'bg-slate-100 text-slate-600'
                                                                    }`}>{summary.status}</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'medications' && (
                                    <div className="space-y-4">
                                        {medications.length === 0 ? (
                                            <div className="text-center py-12 text-slate-500">
                                                No active medications for {patient.full_name}.
                                            </div>
                                        ) : medications.map(med => (
                                            <div key={med.id} className="p-4 bg-white border border-slate-200 rounded-lg">
                                                <div className="flex items-center justify-between mb-2">
                                                    <h4 className="font-bold text-slate-800">{med.name}</h4>
                                                    <span className={`px - 2 py - 0.5 rounded text - xs font - bold ${med.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'} `}>
                                                        {med.status}
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4 text-sm text-slate-500">
                                                    <div><span className="font-medium text-slate-700">Dosage:</span> {med.dosage}</div>
                                                    <div><span className="font-medium text-slate-700">Frequency:</span> {med.frequency}</div>
                                                    <div><span className="font-medium text-slate-700">Prescribed By:</span> {med.prescribed_by}</div>
                                                    <div><span className="font-medium text-slate-700">Start Date:</span> {med.start_date ? new Date(med.start_date).toLocaleDateString() : 'N/A'}</div>
                                                </div>
                                                {med.notes && <p className="mt-3 text-sm text-slate-600 italic border-t border-slate-100 pt-2">{med.notes}</p>}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {activeTab === 'diagnoses' && (
                                    <div className="space-y-6">
                                        {/* DSM-5 Header */}
                                        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-6">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center space-x-3">
                                                    <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                                                        <Brain className="w-6 h-6 text-purple-600" />
                                                    </div>
                                                    <div>
                                                        <h3 className="text-lg font-bold text-slate-800">DSM-5 Diagnostic Profile</h3>
                                                        <p className="text-sm text-purple-600">{diagnoses.length} diagnosis{diagnoses.length !== 1 ? 'es' : ''} recorded</p>
                                                    </div>
                                                </div>
                                                {diagnoses.some(d => d.status === 'Pending Review') && (
                                                    <span className="px-3 py-1.5 bg-yellow-100 text-yellow-700 rounded-full text-sm font-semibold flex items-center space-x-1">
                                                        <span className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></span>
                                                        <span>Pending Review</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {diagnoses.length === 0 ? (
                                            <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                                                <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                                    <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                    </svg>
                                                </div>
                                                <h4 className="text-lg font-semibold text-slate-700 mb-2">No Diagnoses Recorded</h4>
                                                <p className="text-slate-500 text-sm mb-4">Complete a session recording to generate AI-powered DSM-5 analysis</p>
                                                <button className="px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors">
                                                    Start New Session
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="space-y-4">
                                                {/* Current Diagnoses */}
                                                {diagnoses.filter(d => d.status === 'Current' || d.status === 'Pending Review').length > 0 && (
                                                    <div>
                                                        <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Current Diagnoses</h4>
                                                        <div className="space-y-3">
                                                            {diagnoses.filter(d => d.status === 'Current' || d.status === 'Pending Review').map(diag => (
                                                                <div key={diag.id} className={`p-5 rounded-xl border-2 ${
                                                                    diag.status === 'Pending Review'
                                                                        ? 'bg-yellow-50 border-yellow-300'
                                                                        : 'bg-white border-purple-200 hover:border-purple-400'
                                                                } transition-colors`}>
                                                                    <div className="flex items-start justify-between mb-3">
                                                                        <div className="flex items-start space-x-3">
                                                                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold ${
                                                                                diag.status === 'Pending Review' ? 'bg-yellow-200 text-yellow-700' : 'bg-purple-100 text-purple-600'
                                                                            }`}>
                                                                                {diag.dsm_code?.charAt(0) || 'F'}
                                                                            </div>
                                                                            <div>
                                                                                <h4 className="font-bold text-slate-800 text-lg">{diag.disorder_name}</h4>
                                                                                <div className="flex items-center space-x-2 mt-1">
                                                                                    <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded font-mono text-xs font-semibold">
                                                                                        {diag.dsm_code}
                                                                                    </span>
                                                                                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                                                                                        diag.status === 'Pending Review'
                                                                                            ? 'bg-yellow-200 text-yellow-800'
                                                                                            : 'bg-green-100 text-green-700'
                                                                                    }`}>
                                                                                        {diag.status}
                                                                                    </span>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div className="grid grid-cols-2 gap-4 mb-3">
                                                                        <div className="bg-slate-50 rounded-lg p-3">
                                                                            <span className="text-xs font-medium text-slate-500">Diagnosed By</span>
                                                                            <p className="text-sm font-semibold text-slate-700 mt-1">{diag.doctor_name || 'N/A'}</p>
                                                                        </div>
                                                                        <div className="bg-slate-50 rounded-lg p-3">
                                                                            <span className="text-xs font-medium text-slate-500">Date</span>
                                                                            <p className="text-sm font-semibold text-slate-700 mt-1">
                                                                                {diag.diagnosed_date ? new Date(diag.diagnosed_date).toLocaleDateString('en-US', {
                                                                                    year: 'numeric', month: 'short', day: 'numeric'
                                                                                }) : 'N/A'}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    {diag.notes && (
                                                                        <div className="pt-3 border-t border-slate-200">
                                                                            <span className="text-xs font-medium text-slate-500">Clinical Notes</span>
                                                                            <p className="text-sm text-slate-600 mt-1 leading-relaxed">{diag.notes}</p>
                                                                        </div>
                                                                    )}
                                                                    {diag.status === 'Pending Review' && (
                                                                        <div className="mt-4 p-3 bg-yellow-100 rounded-lg">
                                                                            <p className="text-sm text-yellow-800 flex items-center space-x-2">
                                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                                                </svg>
                                                                                <span>This AI-suggested diagnosis requires clinical review and confirmation.</span>
                                                                            </p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Previous Diagnoses */}
                                                {diagnoses.filter(d => d.status === 'Previous').length > 0 && (
                                                    <div className="mt-6">
                                                        <h4 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Previous Diagnoses</h4>
                                                        <div className="space-y-2">
                                                            {diagnoses.filter(d => d.status === 'Previous').map(diag => (
                                                                <div key={diag.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                                                                    <div className="flex items-center justify-between">
                                                                        <div className="flex items-center space-x-3">
                                                                            <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded font-mono text-xs font-semibold">
                                                                                {diag.dsm_code}
                                                                            </span>
                                                                            <span className="font-medium text-slate-700">{diag.disorder_name}</span>
                                                                        </div>
                                                                        <span className="text-sm text-slate-500">
                                                                            {diag.diagnosed_date ? new Date(diag.diagnosed_date).toLocaleDateString() : 'N/A'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'treatment-plan' && (
                                    <div className="space-y-6">
                                        {treatmentPlans.length === 0 ? (
                                            <div className="text-center py-12 text-slate-500">
                                                No active treatment plan documented.
                                            </div>
                                        ) : treatmentPlans.map(plan => (
                                            <div key={plan.id} className="space-y-4">
                                                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                                                    <h4 className="text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Primary Goal</h4>
                                                    <p className="text-slate-700 font-medium">{plan.goal}</p>
                                                </div>
                                                <div className="p-4 bg-white border border-slate-200 rounded-lg">
                                                    <h4 className="text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Interventions</h4>
                                                    <p className="text-slate-600 line-height-relaxed">{plan.intervention}</p>
                                                </div>
                                                <div className="p-4 bg-white border border-slate-200 rounded-lg">
                                                    <h4 className="text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Progress Notes</h4>
                                                    <p className="text-slate-600 line-height-relaxed">{plan.progress_notes || "No progress notes recorded yet."}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Treatment Progress Chart */}
                        <div className="bg-white rounded-xl border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center space-x-2">
                                <TrendingUp className="w-5 h-5 text-primary-600" />
                                <span>Treatment Progress</span>
                            </h3>

                            {/* Chart Placeholder */}
                            <div className="h-64 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-center mb-6">
                                <p className="text-slate-400">Chart visualization linked to patient telemetry</p>
                            </div>

                            {/* Metrics */}
                            <div className="grid grid-cols-3 gap-6">
                                <div className="text-center">
                                    <div className="flex items-center justify-center space-x-2 mb-2">
                                        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                                        <span className="text-sm text-slate-600">Symptom Severity</span>
                                    </div>
                                    <div className="text-3xl font-bold text-slate-800">5/27</div>
                                    <div className="text-sm text-green-600">↓ 72% from baseline</div>
                                </div>
                                <div className="text-center">
                                    <div className="flex items-center justify-center space-x-2 mb-2">
                                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                                        <span className="text-sm text-slate-600">Daily Functionality</span>
                                    </div>
                                    <div className="text-3xl font-bold text-slate-800">90/100</div>
                                    <div className="text-sm text-green-600">↑ 100% improvement</div>
                                </div>
                                <div className="text-center">
                                    <div className="flex items-center justify-center space-x-2 mb-2">
                                        <div className="w-3 h-3 bg-teal-500 rounded-full"></div>
                                        <span className="text-sm text-slate-600">Medication Adherence</span>
                                    </div>
                                    <div className="text-3xl font-bold text-slate-800">95%</div>
                                    <div className="text-sm text-green-600">Consistent adherence</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Sidebar - Right Side (1/3) */}
                    <div className="space-y-6">
                        {/* Contact Information */}
                        <div className="bg-white rounded-xl border border-slate-200 p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-bold text-slate-800">Contact Information</h3>
                                <button className="text-sm text-primary-600 hover:text-primary-700">✏️ Edit</button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-medium text-slate-500 mb-1 block">Email</label>
                                    <div className="flex items-center space-x-2 text-sm text-slate-700">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                        <span className="text-primary-600">{patient.email || "No email recorded"}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-medium text-slate-500 mb-1 block">Phone</label>
                                    <div className="flex items-center space-x-2 text-sm text-slate-700">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                        </svg>
                                        <span>{patient.phone || "No phone recorded"}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-medium text-slate-500 mb-1 block">Address</label>
                                    <div className="flex items-start space-x-2 text-sm text-slate-700">
                                        <svg className="w-4 h-4 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                        <span>{patient.address || "No address recorded"}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Insurance Information */}
                        <div className="bg-white rounded-xl border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-4">Insurance Information</h3>

                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-medium text-slate-500 mb-1 block">Provider</label>
                                        <p className="text-sm font-semibold text-slate-700">{patient.insurance_provider || "N/A"}</p>
                                    </div>
                                    <div>
                                        <label className="text-xs font-medium text-slate-500 mb-1 block">Policy ID</label>
                                        <p className="text-sm font-semibold text-slate-700">{patient.insurance_id || "N/A"}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <EditPatientModal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                patient={patient}
                onPatientUpdated={(updated) => {
                    setPatient(updated);
                    // Also refresh other data if needed
                }}
            />
            <SessionDetailsModal
                isOpen={isSessionDetailsOpen}
                onClose={() => setIsSessionDetailsOpen(false)}
                session={selectedSession}
            />
        </div>
    )
}

export default PatientProfile

