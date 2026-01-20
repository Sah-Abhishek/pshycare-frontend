import React, { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { patientService, recordingService } from '../services/api'
import { exportClinicalSummaryToPDF } from '../utils/pdfExport'
import {
    Brain,
    Search,
    Mic,
    FileText,
    AlertTriangle,
    UserSearch,
    Circle,
    PauseCircle
} from 'lucide-react'

const SessionRecording = () => {
    const location = useLocation()
    const navigate = useNavigate()
    const [selectedPatient, setSelectedPatient] = useState('')
    const [isRecording, setIsRecording] = useState(false)
    const [isPaused, setIsPaused] = useState(false)
    const [recordingTime, setRecordingTime] = useState(0)
    const [recordings, setRecordings] = useState([])
    const [patients, setPatients] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [isDropdownOpen, setIsDropdownOpen] = useState(false)
    const dropdownRef = useRef(null)

    // New states for live transcription
    const [transcript, setTranscript] = useState([])
    const [detectedSymptoms, setDetectedSymptoms] = useState([])
    const [isTranscribing, setIsTranscribing] = useState(false)

    // Clinical summary states
    const [clinicalSummary, setClinicalSummary] = useState(null)
    const [dsm5AnalysisData, setDsm5AnalysisData] = useState(null)
    const [analysisType, setAnalysisType] = useState(null)
    const [summaryId, setSummaryId] = useState(null)
    const [showSummaryModal, setShowSummaryModal] = useState(false)
    const [generatingSummary, setGeneratingSummary] = useState(false)

    const mediaRecorderRef = useRef(null)
    const audioChunksRef = useRef([])
    const recognitionRef = useRef(null)

    useEffect(() => {
        if (location.state && location.state.patientId) {
            setSelectedPatient(location.state.patientId);
        }
    }, [location.state]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Fetch patients first (public endpoint - no auth required)
                const patientsRes = await patientService.getAll();
                if (patientsRes.data) {
                    setPatients(patientsRes.data);
                }
            } catch (err) {
                console.error("Error fetching patients:", err);
            }

            try {
                // Fetch recordings separately (protected endpoint - requires auth)
                const recordingsRes = await recordingService.getAll();
                if (recordingsRes.data) {
                    setRecordings(recordingsRes.data);
                }
            } catch (err) {
                // Recordings may fail if not authenticated - that's okay
                console.error("Error fetching recordings:", err);
            }

            setLoading(false);
        };
        fetchData();
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredPatients = patients.filter(patient =>
        patient.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        patient.status?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        patient.id?.toString().includes(searchTerm) ||
        (patient.case_id && patient.case_id.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const getSelectedPatientName = () => {
        const patient = patients.find(p => p.id.toString() === selectedPatient.toString());
        return patient ? patient.full_name : '';
    };

    // Timer effect
    useEffect(() => {
        let interval
        if (isRecording && !isPaused) {
            interval = setInterval(() => {
                setRecordingTime(prev => prev + 1)
            }, 1000)
        }
        return () => clearInterval(interval)
    }, [isRecording, isPaused])

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60)
        const secs = seconds % 60
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }

    // Symptom detection keywords
    const symptomKeywords = [
        'anxiety', 'anxious', 'worried', 'panic', 'fear', 'nervous',
        'depressed', 'sad', 'hopeless', 'worthless', 'suicide', 'suicidal',
        'insomnia', 'sleep', 'nightmare', 'tired', 'fatigue',
        'anger', 'irritable', 'frustrated', 'rage',
        'hallucination', 'voices', 'paranoid', 'delusional',
        'trauma', 'flashback', 'ptsd', 'abuse',
        'eating', 'weight', 'appetite', 'binge', 'purge',
        'substance', 'alcohol', 'drug', 'addiction', 'withdrawal'
    ]

    const detectSymptoms = (text) => {
        const lowerText = text.toLowerCase()
        const detected = []

        symptomKeywords.forEach(keyword => {
            if (lowerText.includes(keyword) && !detectedSymptoms.includes(keyword)) {
                detected.push(keyword)
            }
        })

        if (detected.length > 0) {
            setDetectedSymptoms(prev => [...new Set([...prev, ...detected])])
        }
    }

    const handleStartRecording = async () => {
        if (!selectedPatient) {
            alert('Please select a patient first')
            return
        }

        try {
            // Start audio recording
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            audioChunksRef.current = [];

            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorderRef.current.onstop = async () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                const audioUrl = URL.createObjectURL(audioBlob);
                console.log("Recording stopped. Audio URL:", audioUrl);
            };

            mediaRecorderRef.current.start();

            // Start Web Speech API for live transcription
            if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                recognitionRef.current = new SpeechRecognition();
                recognitionRef.current.continuous = true;
                recognitionRef.current.interimResults = true;
                recognitionRef.current.lang = 'en-US';

                recognitionRef.current.onresult = (event) => {
                    let interimTranscript = '';
                    let finalTranscript = '';

                    for (let i = event.resultIndex; i < event.results.length; i++) {
                        const transcriptSegment = event.results[i][0].transcript;
                        if (event.results[i].isFinal) {
                            finalTranscript += transcriptSegment + ' ';
                            // Detect symptoms in final transcript
                            detectSymptoms(transcriptSegment);
                        } else {
                            interimTranscript += transcriptSegment;
                        }
                    }

                    if (finalTranscript) {
                        setTranscript(prev => [...prev, {
                            text: finalTranscript.trim(),
                            timestamp: new Date().toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                                hour12: true,
                                timeZone: 'Asia/Kolkata'
                            }),
                            type: 'final'
                        }]);
                    }
                };

                recognitionRef.current.onerror = (event) => {
                    console.error('Speech recognition error:', event.error);
                };

                recognitionRef.current.start();
                setIsTranscribing(true);
            }

            setIsRecording(true)
            setIsPaused(false)
            setRecordingTime(0)
            setTranscript([])
            setDetectedSymptoms([])
        } catch (err) {
            console.error("Error accessing microphone:", err);
            alert("Could not access microphone. Please check permissions.");
        }
    }

    const handlePauseRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            if (isPaused) {
                mediaRecorderRef.current.resume();
                if (recognitionRef.current) {
                    recognitionRef.current.start();
                    setIsTranscribing(true);
                }
            } else {
                mediaRecorderRef.current.pause();
                if (recognitionRef.current) {
                    recognitionRef.current.stop();
                    setIsTranscribing(false);
                }
            }
            setIsPaused(!isPaused)
        }
    }

    const handleStopRecording = async () => {
        console.log('Stop recording button clicked');

        const stopConfirm = window.confirm("Do you want to stop and save this recording?");
        if (!stopConfirm) {
            console.log('User cancelled stop recording');
            return;
        }

        try {
            console.log('Step 1: Stopping media recorder and recognition...');
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
                mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
            }

            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch (err) {
                    console.warn('Speech recognition already stopped:', err);
                }
                setIsTranscribing(false);
            }

            setIsRecording(false)
            setIsPaused(false)

            console.log('Step 2: Preparing data for upload...');
            const transcriptText = (transcript || []).map(t => t?.text || '').join(' ');
            const newRecordingData = {
                patient_id: selectedPatient,
                duration: formatTime(recordingTime),
                audio_url: 'recorded_session_' + Date.now(),
                transcript: transcriptText,
                file_size: `${(recordingTime * 0.1).toFixed(1)} MB`,
                format: 'wav'
            }

            console.log('Step 3: Uploading recording...', newRecordingData);
            const response = await recordingService.upload(newRecordingData);

            if (response.data) {
                setRecordings(prev => [response.data, ...prev]);
            }
            setRecordingTime(0);

            console.log('Step 4: Checking transcript for summary generation...');
            if (transcriptText && transcriptText.trim().length > 0) {
                setGeneratingSummary(true);
                try {
                    console.log('Step 5: Requesting clinical summary...');
                    const summaryResponse = await recordingService.generateClinicalSummary({
                        transcript: transcriptText,
                        patient_id: selectedPatient,
                        duration: formatTime(recordingTime)
                    });

                    console.log('Step 6: Processing summary response:', summaryResponse.data);
                    if (summaryResponse.data && summaryResponse.data.success) {
                        setClinicalSummary(summaryResponse.data.summary);
                        // Capture DSM-5 analysis if available
                        if (summaryResponse.data.dsm5Analysis) {
                            setDsm5AnalysisData(summaryResponse.data.dsm5Analysis);
                            setAnalysisType(summaryResponse.data.analysisType);
                            console.log('DSM-5 Analysis captured:', summaryResponse.data.analysisType);
                        }
                        // Capture persisted summary ID
                        if (summaryResponse.data.summaryId) {
                            setSummaryId(summaryResponse.data.summaryId);
                            // Store in localStorage for refresh resilience
                            localStorage.setItem('lastClinicalSummaryId', summaryResponse.data.summaryId);
                            console.log('Clinical summary persisted with ID:', summaryResponse.data.summaryId);
                        }
                        setShowSummaryModal(true);
                    } else {
                        throw new Error('Summary generation failed: ' + (summaryResponse.data?.message || 'Unknown error'));
                    }
                } catch (summaryError) {
                    console.error('Error generating clinical summary:', summaryError);
                    alert("Recording saved, but AI summary could not be generated: " + summaryError.message);
                } finally {
                    setGeneratingSummary(false);
                }
            } else {
                console.log('No transcript found, skipping summary.');
                alert("Recording saved successfully! (No transcript to analyze)");
            }
        } catch (error) {
            console.error("CRITICAL error in handleStopRecording:", error);
            alert(`Failed to save recording: ${error.message}`);
            setIsRecording(false);
            setIsPaused(false);
            setIsTranscribing(false);
        }
    }

    if (loading) return (
        <div className="flex-1 flex items-center justify-center bg-slate-50 font-display">
            <div className="text-center">
                <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-slate-500 font-medium font-sans">Initializing recording studio...</p>
            </div>
        </div>
    );

    return (
        <div className="flex-1 overflow-y-auto bg-slate-50">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-8 py-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-800 font-display">Session Recording</h1>
                        <p className="text-slate-500 mt-1">Record sessions with live DSM-5 cross-referencing</p>
                    </div>
                    <div className="flex items-center space-x-3">
                        <button className="px-4 py-2 bg-white border-2 border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50 transition-colors flex items-center space-x-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span>Settings</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Content */}
            <div className="px-8 py-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Recording Area - Left (2/3) */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Patient Selection Card */}
                        <div className="bg-white rounded-xl border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-2">Select Patient</h3>
                            <p className="text-sm text-slate-500 mb-4">Choose a patient before starting the session recording</p>

                            <div className="relative" ref={dropdownRef}>
                                <div
                                    className={`flex items-center w-full p-4 pr-10 border-2 rounded-xl bg-white transition-all cursor-text ${isRecording ? 'opacity-75 cursor-not-allowed' : 'hover:border-slate-300 focus-within:border-primary-500 focus-within:ring-4 focus-within:ring-primary-100'} ${isDropdownOpen ? 'border-primary-500 ring-4 ring-primary-100' : 'border-slate-200'}`}
                                    onClick={() => !isRecording && setIsDropdownOpen(true)}
                                >
                                    <input
                                        type="text"
                                        placeholder={selectedPatient ? getSelectedPatientName() : "Search for a patient..."}
                                        value={isDropdownOpen ? searchTerm : (selectedPatient ? getSelectedPatientName() : searchTerm)}
                                        onChange={(e) => {
                                            setSearchTerm(e.target.value);
                                            setIsDropdownOpen(true);
                                        }}
                                        onFocus={() => setIsDropdownOpen(true)}
                                        className="w-full bg-transparent outline-none text-slate-700 font-medium placeholder:text-slate-400"
                                        disabled={isRecording}
                                    />
                                    <svg
                                        className={`absolute right-4 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-400 transition-transform cursor-pointer ${isDropdownOpen ? 'rotate-180 text-primary-500' : ''}`}
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            !isRecording && setIsDropdownOpen(!isDropdownOpen);
                                        }}
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </div>

                                {isDropdownOpen && !isRecording && (
                                    <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-64 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200">
                                        {filteredPatients.length > 0 ? (
                                            <div className="p-2">
                                                {filteredPatients.map(patient => (
                                                    <button
                                                        key={patient.id}
                                                        onClick={() => {
                                                            setSelectedPatient(patient.id);
                                                            setSearchTerm('');
                                                            setIsDropdownOpen(false);
                                                        }}
                                                        className={`w-full text-left p-3 rounded-lg flex items-center justify-between transition-colors ${selectedPatient.toString() === patient.id.toString()
                                                            ? 'bg-primary-50 border-primary-100 border text-primary-700'
                                                            : 'hover:bg-slate-50 text-slate-700'
                                                            }`}
                                                    >
                                                        <div className="flex flex-col">
                                                            <span className="font-bold text-sm">{patient.full_name}</span>
                                                            <span className="text-[10px] text-slate-500 uppercase tracking-wider">{patient.case_id || 'ID-#' + patient.id}</span>
                                                        </div>
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${patient.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                                                            {patient.status}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="p-8 text-center">
                                                <UserSearch className="w-12 h-12 mb-2 text-slate-300" />
                                                <p className="text-slate-500 font-medium">No patients found</p>
                                                <p className="text-xs text-slate-400 mt-1">Try a different name or ID</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Recording Interface Card */}
                        <div className="bg-white rounded-xl border border-slate-200 p-12">
                            <div className="flex flex-col items-center justify-center space-y-8">
                                {/* Microphone Icon */}
                                <div className={`relative ${isRecording && !isPaused ? 'animate-pulse' : ''}`}>
                                    <div className={`w-40 h-40 rounded-full flex items-center justify-center ${isRecording
                                        ? isPaused
                                            ? 'bg-yellow-100'
                                            : 'bg-red-100'
                                        : 'bg-slate-100'
                                        }`}>
                                        <div className={`w-32 h-32 rounded-full flex items-center justify-center ${isRecording
                                            ? isPaused
                                                ? 'bg-yellow-500'
                                                : 'bg-red-500 shadow-lg shadow-red-300'
                                            : 'bg-teal-500'
                                            }`}>
                                            <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                            </svg>
                                        </div>
                                    </div>
                                    {isRecording && !isPaused && (
                                        <div className="absolute inset-0 rounded-full border-4 border-red-500 animate-ping opacity-75"></div>
                                    )}
                                </div>

                                {/* Timer */}
                                <div className="text-center">
                                    <div className="text-5xl font-bold text-slate-800 font-mono mb-2 tracking-tighter">
                                        {formatTime(recordingTime)}
                                    </div>
                                    <p className="text-slate-500 font-medium">
                                        {isRecording
                                            ? isPaused
                                                ? 'Recording paused'
                                                : <span className="flex items-center gap-1"><Circle className="w-3 h-3 text-red-500 fill-red-500" /> Recording in progress...</span>
                                            : 'Ready to start clinical session'
                                        }
                                    </p>
                                </div>

                                {/* Control Buttons */}
                                <div className="flex items-center space-x-4">
                                    {!isRecording ? (
                                        <button
                                            onClick={handleStartRecording}
                                            className="btn-primary px-10 py-5 text-xl flex items-center space-x-3 rounded-2xl shadow-xl shadow-primary-200"
                                        >
                                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                            </svg>
                                            <span>Start Recording</span>
                                        </button>
                                    ) : (
                                        <>
                                            <button
                                                onClick={handlePauseRecording}
                                                className="px-8 py-4 bg-yellow-500 hover:bg-yellow-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-yellow-100 flex items-center space-x-3"
                                            >
                                                {isPaused ? (
                                                    <>
                                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        <span>Resume Session</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        <span>Pause Session</span>
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                onClick={handleStopRecording}
                                                className="px-8 py-4 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-100 flex items-center space-x-3"
                                            >
                                                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                                                    <rect x="6" y="6" width="12" height="12" rx="2" />
                                                </svg>
                                                <span>End Session</span>
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* AI Live Insights (shown during recording) */}
                        {isRecording && !isPaused && (
                            <div className="bg-gradient-to-br from-indigo-50/50 to-purple-50/50 rounded-2xl border border-indigo-100 p-8">
                                <div className="flex items-start space-x-4">
                                    <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                                        <Brain className="w-6 h-6 text-white" />
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-xl font-bold text-slate-800 mb-3 font-display">Live Clinical Intelligence</h3>
                                        <p className="text-slate-600 mb-6 leading-relaxed">
                                            The neural engine is actively listening for clinical keywords, behavioral patterns, and DSM-5 diagnostic indicators...
                                        </p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="flex items-center space-x-3 p-4 bg-white/60 rounded-xl border border-white">
                                                <div className="w-3 h-3 bg-green-500 rounded-full animate-ping"></div>
                                                <span className="text-sm font-semibold text-slate-700">Acoustic Logic Active</span>
                                            </div>
                                            <div className="flex items-center space-x-3 p-4 bg-white/60 rounded-xl border border-white">
                                                <div className="w-3 h-3 bg-blue-500 rounded-full animate-ping"></div>
                                                <span className="text-sm font-semibold text-slate-700">DSM-5 Correlation Active</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Live Transcription Box */}
                        {isRecording && (
                            <div className="bg-white rounded-2xl border-2 border-slate-200 overflow-hidden shadow-xl">
                                <div className="bg-gradient-to-r from-slate-800 to-slate-700 px-6 py-4 flex items-center justify-between">
                                    <div className="flex items-center space-x-3">
                                        <div className={`w-3 h-3 rounded-full ${isTranscribing ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                                        <h3 className="text-lg font-bold text-white font-display">Live Transcription</h3>
                                    </div>
                                    <div className="flex items-center space-x-4">
                                        <span className="text-xs font-medium text-slate-300">
                                            {isTranscribing ? <span className="flex items-center gap-1"><Mic className="w-3 h-3" /> Listening...</span> : <span className="flex items-center gap-1"><PauseCircle className="w-3 h-3" /> Paused</span>}
                                        </span>
                                        <span className="px-3 py-1 bg-slate-900 text-white text-xs font-bold rounded-full">
                                            {transcript.length} segments
                                        </span>
                                    </div>
                                </div>

                                {/* Transcript Display */}
                                <div className="p-6 bg-slate-50">
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                        <div className="lg:col-span-2">
                                            <div className="bg-white rounded-xl border border-slate-200 p-4 h-96 overflow-y-auto">
                                                {transcript.length > 0 ? (
                                                    <div className="space-y-4">
                                                        {transcript.map((entry, index) => {
                                                            const hasSymptom = symptomKeywords.some(keyword =>
                                                                entry.text.toLowerCase().includes(keyword)
                                                            );

                                                            return (
                                                                <div
                                                                    key={index}
                                                                    className={`p-4 rounded-lg border-l-4 ${hasSymptom
                                                                        ? 'bg-yellow-50 border-yellow-500'
                                                                        : 'bg-slate-50 border-slate-300'
                                                                        }`}
                                                                >
                                                                    <div className="flex items-start justify-between mb-2">
                                                                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                                                            {entry.timestamp}
                                                                        </span>
                                                                        {hasSymptom && (
                                                                            <span className="px-2 py-0.5 bg-yellow-500 text-white text-[10px] font-bold rounded-full">
                                                                                <AlertTriangle className="w-3 h-3 inline mr-1" />SYMPTOM DETECTED
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-slate-700 leading-relaxed">
                                                                        {entry.text}
                                                                    </p>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="h-full flex flex-col items-center justify-center text-center">
                                                        <svg className="w-16 h-16 text-slate-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                                        </svg>
                                                        <p className="text-slate-400 font-medium">Waiting for speech...</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            <div className="bg-white rounded-xl border border-slate-200 p-5">
                                                <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center space-x-2">
                                                    <Search className="w-4 h-4" />
                                                    <span>Detected Keywords</span>
                                                </h4>
                                                <div className="flex flex-wrap gap-2">
                                                    {detectedSymptoms.map((symptom, index) => (
                                                        <span key={index} className="px-3 py-1.5 bg-yellow-100 text-yellow-700 text-xs font-bold rounded-full border border-yellow-200">
                                                            {symptom}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Sidebar */}
                    <div className="space-y-6">
                        <div className="bg-white rounded-xl border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-4">Session Stats</h3>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-slate-500">Duration</span>
                                    <span className="text-sm font-bold text-slate-800">{formatTime(recordingTime)}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-slate-500">Symptom Flags</span>
                                    <span className="text-sm font-bold text-yellow-600">{detectedSymptoms.length}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-xl border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-4">Recent Archives</h3>
                            <div className="space-y-4">
                                {recordings.slice(0, 5).map(rec => (
                                    <div key={rec.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                        <p className="text-sm font-bold text-slate-800 mb-1">{rec.patient_name || 'Anonymous'}</p>
                                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                                            <span>{new Date(rec.created_at).toLocaleDateString()}</span>
                                            <span>{rec.duration}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Clinical Summary Modal */}
            {showSummaryModal && clinicalSummary && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl w-full max-w-4xl my-8 shadow-2xl overflow-hidden">
                        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-8 py-6 flex items-center justify-between sticky top-0 z-10">
                            <div>
                                <h2 className="text-2xl font-bold text-white flex items-center space-x-3">
                                    <span>AI Clinical Summary</span>
                                    {dsm5AnalysisData && (
                                        <span className="px-3 py-1 bg-white/20 rounded-full text-sm font-semibold flex items-center space-x-1">
                                            <Brain className="w-5 h-5" />
                                            <span>DSM-5 Analysis Ready</span>
                                        </span>
                                    )}
                                </h2>
                                <div className="flex items-center space-x-3 mt-1">
                                    <p className="text-indigo-100 text-sm">
                                        {analysisType === 'ai-powered'
                                            ? 'Powered by OpenAI GPT-4o'
                                            : 'Keyword-based analysis (fallback)'}
                                    </p>
                                    {summaryId && (
                                        <span className="px-2 py-0.5 bg-white/10 rounded text-xs text-indigo-200">
                                            Saved #{summaryId}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button onClick={() => setShowSummaryModal(false)} className="text-white hover:text-indigo-100 transition-colors">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <div className="p-8 space-y-8">
                            {/* DSM-5 Analysis Highlight */}
                            {dsm5AnalysisData?.dsm5Assessment?.primaryDiagnosis && (
                                <div className="p-6 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl border border-purple-200">
                                    <div className="flex items-center space-x-2 mb-3">
                                        <Brain className="w-6 h-6" />
                                        <h3 className="text-lg font-bold text-slate-800">Primary Diagnostic Consideration</h3>
                                    </div>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <p className="text-xl font-bold text-purple-700">{dsm5AnalysisData.dsm5Assessment.primaryDiagnosis.name}</p>
                                            <p className="text-sm font-mono text-purple-500 mt-1">{dsm5AnalysisData.dsm5Assessment.primaryDiagnosis.code}</p>
                                            <p className="text-sm text-slate-600 mt-2">
                                                Confidence: <span className="font-semibold">{dsm5AnalysisData.dsm5Assessment.primaryDiagnosis.confidence}</span>
                                            </p>
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                                            dsm5AnalysisData.riskAssessment?.overallRisk === 'High' ? 'bg-red-100 text-red-700' :
                                            dsm5AnalysisData.riskAssessment?.overallRisk === 'Moderate' ? 'bg-yellow-100 text-yellow-700' :
                                            'bg-green-100 text-green-700'
                                        }`}>
                                            Risk: {dsm5AnalysisData.riskAssessment?.overallRisk || 'Low'}
                                        </span>
                                    </div>
                                    <p className="text-sm text-purple-600 mt-4 p-3 bg-white/50 rounded-lg">
                                        Click "Create Session Notes" to view the full DSM-5 analysis with detailed symptoms, risk assessment, and treatment recommendations.
                                    </p>
                                </div>
                            )}

                            {/* Summary Content mapping from clinicalSummary would go here, simplified for restoration */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="p-6 bg-blue-50 rounded-xl border border-blue-100">
                                    <h4 className="text-xs font-bold text-blue-600 uppercase mb-2">Mood & Affect</h4>
                                    <p className="text-slate-800 font-medium">{clinicalSummary.overview?.mood || 'N/A'} / {clinicalSummary.overview?.affect || 'N/A'}</p>
                                </div>
                                <div className="p-6 bg-purple-50 rounded-xl border border-purple-100">
                                    <h4 className="text-xs font-bold text-purple-600 uppercase mb-2">Engagement</h4>
                                    <p className="text-slate-800 font-medium">{clinicalSummary.overview?.engagement || 'N/A'}</p>
                                </div>
                            </div>

                            <div className="mt-8 flex items-center justify-end space-x-4">
                                <button
                                    onClick={() => {
                                        const transcriptText = transcript.map(t => t.text).join(' ');
                                        navigate('/notes', {
                                            state: {
                                                transcript: transcriptText,
                                                summary: clinicalSummary,
                                                dsm5Analysis: dsm5AnalysisData,
                                                analysisType: analysisType,
                                                patientId: selectedPatient,
                                                summaryId: summaryId
                                            }
                                        });
                                    }}
                                    className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-lg shadow-primary-200 transition-all flex items-center space-x-2"
                                >
                                    <FileText className="w-5 h-5" />
                                    <span>Create Session Notes</span>
                                </button>
                                <button
                                    onClick={() => {
                                        const selectedPatientData = patients.find(p => p.id === parseInt(selectedPatient));
                                        const patientName = selectedPatientData?.full_name || 'Patient';
                                        exportClinicalSummaryToPDF(clinicalSummary, patientName);
                                    }}
                                    className="px-6 py-3 bg-white border-2 border-indigo-600 text-indigo-600 hover:bg-indigo-50 font-bold rounded-xl transition-all flex items-center space-x-2"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                                    </svg>
                                    <span>Export Summary</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Generating Summary Loader */}
            {generatingSummary && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl p-8 shadow-2xl text-center">
                        <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                        <h3 className="text-xl font-bold text-slate-800 mb-2">Generating Clinical Summary...</h3>
                        <p className="text-slate-500">Analyzing transcript with AI</p>
                    </div>
                </div>
            )}
        </div>
    )
}

export default SessionRecording
