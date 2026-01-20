import React, { useState } from 'react'
import { recordingService } from '../services/api'

const DSM5AnalysisPanel = ({ analysis, patientId, onDiagnosisSaved }) => {
  const [savingDiagnosis, setSavingDiagnosis] = useState(null)
  const [expandedSections, setExpandedSections] = useState({
    diagnosis: true,
    symptoms: true,
    risk: true,
    treatment: false
  })

  if (!analysis) {
    return (
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-8 text-center">
        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-slate-700 mb-2">No DSM-5 Analysis Available</h3>
        <p className="text-slate-500">Complete a session recording to generate AI-powered clinical analysis.</p>
      </div>
    )
  }

  const toggleSection = (section) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  const handleSaveDiagnosis = async (diagnosis) => {
    if (!patientId) {
      alert('Patient ID is required to save diagnosis')
      return
    }

    setSavingDiagnosis(diagnosis.code)
    try {
      await recordingService.saveDiagnosis({
        patient_id: patientId,
        dsm_code: diagnosis.code,
        disorder_name: diagnosis.name,
        confidence: diagnosis.confidence,
        notes: diagnosis.supportingEvidence?.join('; ') || diagnosis.reasoning
      })
      if (onDiagnosisSaved) onDiagnosisSaved(diagnosis)
      alert('Diagnosis saved successfully!')
    } catch (error) {
      console.error('Error saving diagnosis:', error)
      alert('Failed to save diagnosis: ' + (error.response?.data?.message || error.message))
    } finally {
      setSavingDiagnosis(null)
    }
  }

  const getRiskColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'critical': return 'bg-red-600'
      case 'high': return 'bg-red-500'
      case 'moderate': return 'bg-yellow-500'
      case 'low': return 'bg-green-500'
      default: return 'bg-slate-400'
    }
  }

  const getRiskBgColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'critical': return 'bg-red-50 border-red-200'
      case 'high': return 'bg-red-50 border-red-200'
      case 'moderate': return 'bg-yellow-50 border-yellow-200'
      case 'low': return 'bg-green-50 border-green-200'
      default: return 'bg-slate-50 border-slate-200'
    }
  }

  const getConfidenceBadge = (confidence) => {
    const colors = {
      high: 'bg-green-100 text-green-700 border-green-200',
      moderate: 'bg-yellow-100 text-yellow-700 border-yellow-200',
      low: 'bg-slate-100 text-slate-600 border-slate-200'
    }
    return colors[confidence?.toLowerCase()] || colors.low
  }

  const dsm5 = analysis.dsm5Assessment
  const symptoms = analysis.symptomProfile
  const risk = analysis.riskAssessment
  const treatment = analysis.treatmentRecommendations
  const session = analysis.sessionAnalysis
  const notes = analysis.clinicalNotes

  return (
    <div className="space-y-6">
      {/* Analysis Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              <h2 className="text-xl text-black font-bold">DSM-5 Clinical Analysis</h2>
            </div>
            <p className="text-indigo-800 text-sm">
              {analysis.metadata?.model === 'gpt-4o' ? 'AI-Powered Analysis' : 'Keyword-Based Analysis'}
              {' '}&bull;{' '}
              {new Date(analysis.metadata?.analyzedAt).toLocaleString()}
            </p>
          </div>
          <div className={`px-4 py-2 rounded-lg ${getRiskColor(risk?.overallRisk)} bg-opacity-90`}>
            <span className="text-xs uppercase tracking-wide font-semibold">Risk Level</span>
            <div className="text-lg font-bold">{risk?.overallRisk || 'N/A'}</div>
          </div>
        </div>
      </div>

      {/* Session Overview */}
      {session && (
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center space-x-2">
            <span className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </span>
            <span>Session Overview</span>
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-50 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Mood</span>
              <p className="text-lg font-semibold text-slate-800 mt-1">{session.mood || 'N/A'}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Affect</span>
              <p className="text-lg font-semibold text-slate-800 mt-1">{session.affect || 'N/A'}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Thought Process</span>
              <p className="text-lg font-semibold text-slate-800 mt-1">{session.thoughtProcess || 'N/A'}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Key Themes</span>
              <p className="text-sm font-medium text-slate-700 mt-1">{session.keyThemes?.slice(0, 2).join(', ') || 'N/A'}</p>
            </div>
          </div>
          {session.primaryConcerns?.length > 0 && (
            <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <h4 className="text-sm font-semibold text-amber-800 mb-2">Primary Concerns Identified</h4>
              <ul className="space-y-1">
                {session.primaryConcerns.map((concern, i) => (
                  <li key={i} className="text-sm text-amber-700 flex items-center space-x-2">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                    <span>{concern}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* DSM-5 Diagnoses Section */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <button
          onClick={() => toggleSection('diagnosis')}
          className="w-full p-6 flex items-center justify-between hover:bg-slate-50 transition-colors"
        >
          <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
            <span className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <span>DSM-5 Diagnostic Considerations</span>
          </h3>
          <svg className={`w-5 h-5 text-slate-400 transition-transform ${expandedSections.diagnosis ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {expandedSections.diagnosis && dsm5 && (
          <div className="px-6 pb-6 space-y-4">
            {/* Primary Diagnosis */}
            {dsm5.primaryDiagnosis && (
              <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-xl p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="px-2 py-0.5 bg-purple-600 text-white text-xs font-bold rounded">PRIMARY</span>
                      <span className={`px-2 py-0.5 text-xs font-semibold rounded border ${getConfidenceBadge(dsm5.primaryDiagnosis.confidence)}`}>
                        {dsm5.primaryDiagnosis.confidence} Confidence
                      </span>
                    </div>
                    <h4 className="text-xl font-bold text-slate-800">{dsm5.primaryDiagnosis.name}</h4>
                    <p className="text-sm font-mono text-purple-600 mt-1">{dsm5.primaryDiagnosis.code}</p>
                    {dsm5.primaryDiagnosis.supportingEvidence?.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-purple-200">
                        <p className="text-xs font-semibold text-slate-600 mb-2">Supporting Evidence:</p>
                        <ul className="space-y-1">
                          {dsm5.primaryDiagnosis.supportingEvidence.map((evidence, i) => (
                            <li key={i} className="text-sm text-slate-600 flex items-start space-x-2">
                              <svg className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>{evidence}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => handleSaveDiagnosis(dsm5.primaryDiagnosis)}
                    disabled={savingDiagnosis === dsm5.primaryDiagnosis.code}
                    className="ml-4 px-4 py-2 bg-purple-600 text-white text-sm font-semibold rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
                  >
                    {savingDiagnosis === dsm5.primaryDiagnosis.code ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                      </svg>
                    )}
                    <span>Save to Record</span>
                  </button>
                </div>
              </div>
            )}

            {/* Differential Diagnoses */}
            {dsm5.differentialDiagnoses?.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">Differential Diagnoses</h4>
                {dsm5.differentialDiagnoses.map((diag, i) => (
                  <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="font-mono text-xs text-slate-500">{diag.code}</span>
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded border ${getConfidenceBadge(diag.confidence)}`}>
                          {diag.confidence}
                        </span>
                      </div>
                      <h5 className="font-semibold text-slate-800">{diag.name}</h5>
                      {diag.reasoning && <p className="text-sm text-slate-500 mt-1">{diag.reasoning}</p>}
                    </div>
                    <button
                      onClick={() => handleSaveDiagnosis(diag)}
                      disabled={savingDiagnosis === diag.code}
                      className="px-3 py-1.5 bg-slate-200 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-300 disabled:opacity-50 transition-colors"
                    >
                      {savingDiagnosis === diag.code ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Rule Out Conditions */}
            {dsm5.ruleOutConditions?.length > 0 && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                <h4 className="text-sm font-semibold text-orange-800 mb-2 flex items-center space-x-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>Conditions to Rule Out</span>
                </h4>
                <ul className="space-y-1">
                  {dsm5.ruleOutConditions.map((condition, i) => (
                    <li key={i} className="text-sm text-orange-700">&bull; {condition}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Symptom Profile Section */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <button
          onClick={() => toggleSection('symptoms')}
          className="w-full p-6 flex items-center justify-between hover:bg-slate-50 transition-colors"
        >
          <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
            <span className="w-8 h-8 bg-teal-100 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </span>
            <span>Symptom Profile</span>
          </h3>
          <svg className={`w-5 h-5 text-slate-400 transition-transform ${expandedSections.symptoms ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {expandedSections.symptoms && symptoms && (
          <div className="px-6 pb-6">
            {/* Functional Impairment */}
            {symptoms.functionalImpairment && (
              <div className="mb-4 p-4 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-600">Functional Impairment Level</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-bold ${symptoms.functionalImpairment.level === 'Severe' ? 'bg-red-100 text-red-700' :
                    symptoms.functionalImpairment.level === 'Moderate' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                    {symptoms.functionalImpairment.level}
                  </span>
                </div>
                {symptoms.functionalImpairment.affectedAreas?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {symptoms.functionalImpairment.affectedAreas.map((area, i) => (
                      <span key={i} className="px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-600">
                        {area}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Present Symptoms */}
            {symptoms.presentSymptoms?.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-slate-600 uppercase tracking-wide">Present Symptoms</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {symptoms.presentSymptoms.map((symptom, i) => (
                    <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <h5 className="font-medium text-slate-800">{symptom.symptom}</h5>
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded ${symptom.severity === 'Severe' ? 'bg-red-100 text-red-700' :
                          symptom.severity === 'Moderate' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-green-100 text-green-700'
                          }`}>
                          {symptom.severity}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 space-y-1">
                        <p><span className="font-medium">Frequency:</span> {symptom.frequency}</p>
                        <p><span className="font-medium">Duration:</span> {symptom.duration}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Risk Assessment Section */}
      <div className={`rounded-xl border overflow-hidden ${getRiskBgColor(risk?.overallRisk)}`}>
        <button
          onClick={() => toggleSection('risk')}
          className="w-full p-6 flex items-center justify-between hover:bg-white/50 transition-colors"
        >
          <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
            <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${risk?.overallRisk === 'High' || risk?.overallRisk === 'Critical' ? 'bg-red-200' : 'bg-amber-100'
              }`}>
              <svg className={`w-4 h-4 ${risk?.overallRisk === 'High' || risk?.overallRisk === 'Critical' ? 'text-red-600' : 'text-amber-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </span>
            <span>Risk Assessment</span>
          </h3>
          <svg className={`w-5 h-5 text-slate-400 transition-transform ${expandedSections.risk ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {expandedSections.risk && risk && (
          <div className="px-6 pb-6 space-y-4">
            {/* Suicidal Ideation */}
            {risk.suicidalIdeation && (
              <div className={`p-4 rounded-lg border ${risk.suicidalIdeation.present ? 'bg-red-50 border-red-300' : 'bg-green-50 border-green-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-slate-800">Suicidal Ideation</h4>
                  <span className={`px-3 py-1 rounded-full text-sm font-bold ${risk.suicidalIdeation.present ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
                    {risk.suicidalIdeation.present ? 'PRESENT' : 'Not Detected'}
                  </span>
                </div>
                <p className="text-sm text-slate-600">Severity: {risk.suicidalIdeation.severity}</p>
                {risk.suicidalIdeation.immediateAction && (
                  <p className="text-sm font-medium text-red-700 mt-2 p-2 bg-red-100 rounded">
                    Action Required: {risk.suicidalIdeation.immediateAction}
                  </p>
                )}
              </div>
            )}

            {/* Risk & Protective Factors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {risk.riskFactors?.length > 0 && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <h4 className="text-sm font-semibold text-red-800 mb-2">Risk Factors</h4>
                  <ul className="space-y-1">
                    {risk.riskFactors.map((factor, i) => (
                      <li key={i} className="text-sm text-red-700 flex items-center space-x-2">
                        <span className="w-1.5 h-1.5 bg-red-500 rounded-full"></span>
                        <span>{factor}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {risk.protectiveFactors?.length > 0 && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                  <h4 className="text-sm font-semibold text-green-800 mb-2">Protective Factors</h4>
                  <ul className="space-y-1">
                    {risk.protectiveFactors.map((factor, i) => (
                      <li key={i} className="text-sm text-green-700 flex items-center space-x-2">
                        <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                        <span>{factor}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Treatment Recommendations Section */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <button
          onClick={() => toggleSection('treatment')}
          className="w-full p-6 flex items-center justify-between hover:bg-slate-50 transition-colors"
        >
          <h3 className="text-lg font-bold text-slate-800 flex items-center space-x-2">
            <span className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </span>
            <span>Treatment Recommendations</span>
          </h3>
          <svg className={`w-5 h-5 text-slate-400 transition-transform ${expandedSections.treatment ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {expandedSections.treatment && treatment && (
          <div className="px-6 pb-6 space-y-4">
            {/* Immediate Interventions */}
            {treatment.immediateInterventions?.length > 0 && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                <h4 className="text-sm font-semibold text-red-800 mb-2 flex items-center space-x-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Immediate Interventions Required</span>
                </h4>
                <ul className="space-y-1">
                  {treatment.immediateInterventions.map((item, i) => (
                    <li key={i} className="text-sm text-red-700 font-medium">&bull; {item}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Psychotherapy */}
            {treatment.psychotherapy && (
              <div className="p-4 bg-slate-50 rounded-lg">
                <h4 className="text-sm font-semibold text-slate-800 mb-3">Recommended Psychotherapy</h4>
                <div className="flex flex-wrap gap-2 mb-3">
                  {treatment.psychotherapy.recommended?.map((therapy, i) => (
                    <span key={i} className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-sm font-medium">
                      {therapy}
                    </span>
                  ))}
                </div>
                {treatment.psychotherapy.rationale && (
                  <p className="text-sm text-slate-600 italic">{treatment.psychotherapy.rationale}</p>
                )}
              </div>
            )}

            {/* Follow-up & Referrals */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 className="text-sm font-semibold text-blue-800 mb-2">Follow-up Timeline</h4>
                <p className="text-lg font-bold text-blue-700">{treatment.followUpTimeline}</p>
              </div>
              {treatment.medicationConsideration && (
                <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <h4 className="text-sm font-semibold text-purple-800 mb-2">Medication Consideration</h4>
                  <p className={`text-lg font-bold ${treatment.medicationConsideration.warranted ? 'text-purple-700' : 'text-slate-500'}`}>
                    {treatment.medicationConsideration.warranted ? 'Recommended' : 'Not Indicated'}
                  </p>
                  {treatment.medicationConsideration.notes && (
                    <p className="text-sm text-purple-600 mt-1">{treatment.medicationConsideration.notes}</p>
                  )}
                </div>
              )}
            </div>

            {/* Referrals */}
            {treatment.referrals?.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <h4 className="text-sm font-semibold text-amber-800 mb-2">Recommended Referrals</h4>
                <ul className="space-y-1">
                  {treatment.referrals.map((referral, i) => (
                    <li key={i} className="text-sm text-amber-700">&bull; {referral}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Clinical Notes Summary */}
      {notes && (
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Session Summary</h3>
          <p className="text-slate-700 leading-relaxed mb-4">{notes.sessionSummary}</p>

          {notes.patientStrengths?.length > 0 && (
            <div className="mb-4">
              <h4 className="text-sm font-semibold text-slate-600 mb-2">Patient Strengths</h4>
              <div className="flex flex-wrap gap-2">
                {notes.patientStrengths.map((strength, i) => (
                  <span key={i} className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm">
                    {strength}
                  </span>
                ))}
              </div>
            </div>
          )}

          {notes.areasForFocus?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-600 mb-2">Areas for Future Focus</h4>
              <ul className="space-y-1">
                {notes.areasForFocus.map((area, i) => (
                  <li key={i} className="text-sm text-slate-600 flex items-center space-x-2">
                    <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                    </svg>
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Disclaimer */}
      <div className="p-4 bg-slate-100 border border-slate-300 rounded-lg">
        <p className="text-xs text-slate-500 leading-relaxed">
          <strong>Disclaimer:</strong> {analysis.disclaimer || 'This AI-generated assessment is intended to assist clinical decision-making and should not replace professional clinical judgment. All diagnoses require comprehensive evaluation by a licensed mental health professional.'}
        </p>
      </div>
    </div>
  )
}

export default DSM5AnalysisPanel
