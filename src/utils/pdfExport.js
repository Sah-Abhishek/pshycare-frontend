import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const exportClinicalSummaryToPDF = (summary, patientName) => {
    try {
        console.log('Starting PDF export...');
        console.log('Summary data:', summary);
        console.log('Patient name:', patientName);

        const doc = new jsPDF();

        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        let yPosition = 20;

        // Header
        doc.setFillColor(79, 70, 229); // Indigo-600
        doc.rect(0, 0, pageWidth, 40, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(24);
        doc.setFont(undefined, 'bold');
        doc.text('AI Clinical Summary', pageWidth / 2, 20, { align: 'center' });

        doc.setFontSize(12);
        doc.setFont(undefined, 'normal');
        doc.text(`Patient: ${patientName || 'Unknown'}`, pageWidth / 2, 30, { align: 'center' });

        yPosition = 50;
        doc.setTextColor(0, 0, 0);

        // Session Overview
        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('Session Overview', 14, yPosition);
        yPosition += 10;

        let tableResult = autoTable(doc, {
            startY: yPosition,
            head: [['Metric', 'Value']],
            body: [
                ['Mood', summary.overview.mood],
                ['Mood Score', `${summary.overview.moodScore}/10`],
                ['Affect', summary.overview.affect],
                ['Engagement', summary.overview.engagement],
            ],
            theme: 'grid',
            headStyles: { fillColor: [79, 70, 229] },
            margin: { left: 14, right: 14 },
        });
        yPosition = doc.lastAutoTable.finalY + 15;

        // Reported Symptoms
        if (yPosition > pageHeight - 60) {
            doc.addPage();
            yPosition = 20;
        }

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('Reported Symptoms', 14, yPosition);
        yPosition += 10;

        autoTable(doc, {
            startY: yPosition,
            head: [['Symptom', 'Severity']],
            body: summary.symptoms.reported.map(symptom => [symptom, summary.symptoms.severity]),
            theme: 'striped',
            headStyles: { fillColor: [79, 70, 229] },
            margin: { left: 14, right: 14 },
        });
        yPosition = doc.lastAutoTable.finalY + 15;

        // Risk Assessment
        if (yPosition > pageHeight - 60) {
            doc.addPage();
            yPosition = 20;
        }

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('Risk Assessment', 14, yPosition);
        yPosition += 10;

        const riskColor = summary.riskAssessment.color === 'red' ? [220, 38, 38] :
            summary.riskAssessment.color === 'yellow' ? [234, 179, 8] : [34, 197, 94];

        autoTable(doc, {
            startY: yPosition,
            head: [['Assessment']],
            body: [
                [`Risk Level: ${summary.riskAssessment.level}`],
                ...summary.riskAssessment.concerns.map(c => [c])
            ],
            theme: 'plain',
            headStyles: { fillColor: riskColor, textColor: [255, 255, 255] },
            margin: { left: 14, right: 14 },
            styles: { cellPadding: 5 },
        });
        yPosition = doc.lastAutoTable.finalY + 15;

        // Possible Diagnoses
        if (yPosition > pageHeight - 80) {
            doc.addPage();
            yPosition = 20;
        }

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('Possible DSM-5 Diagnoses', 14, yPosition);
        yPosition += 10;

        autoTable(doc, {
            startY: yPosition,
            head: [['Code', 'Diagnosis', 'Confidence']],
            body: summary.clinicalImpression.possibleDiagnoses.map(d => [
                d.code,
                d.name,
                d.confidence
            ]),
            theme: 'grid',
            headStyles: { fillColor: [79, 70, 229] },
            margin: { left: 14, right: 14 },
        });
        yPosition = doc.lastAutoTable.finalY + 15;

        // Treatment Recommendations
        if (yPosition > pageHeight - 80) {
            doc.addPage();
            yPosition = 20;
        }

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('Treatment Recommendations', 14, yPosition);
        yPosition += 10;

        autoTable(doc, {
            startY: yPosition,
            head: [['#', 'Recommendation']],
            body: summary.treatmentPlan.recommendations.map((rec, idx) => [
                (idx + 1).toString(),
                rec
            ]),
            theme: 'striped',
            headStyles: { fillColor: [34, 197, 94] },
            margin: { left: 14, right: 14 },
        });
        yPosition = doc.lastAutoTable.finalY + 10;

        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.setFont(undefined, 'bold');
        doc.text(`Follow-up: ${summary.treatmentPlan.followUp}`, 14, yPosition);
        yPosition += 15;

        // Next Steps
        if (yPosition > pageHeight - 60) {
            doc.addPage();
            yPosition = 20;
        }

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('Next Steps', 14, yPosition);
        yPosition += 10;

        autoTable(doc, {
            startY: yPosition,
            body: summary.nextSteps.map(step => [step]),
            theme: 'plain',
            styles: { cellPadding: 5, fontSize: 11 },
            margin: { left: 14, right: 14 },
            alternateRowStyles: { fillColor: [243, 244, 246] },
        });

        // Footer
        const timestamp = new Date().toLocaleString();
        doc.setFontSize(9);
        doc.setTextColor(100, 100, 100);
        doc.text(`Generated: ${timestamp}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
        doc.text('PsychCare - HIPAA Compliant Mental Health Platform', pageWidth / 2, pageHeight - 5, { align: 'center' });

        // Save the PDF
        const filename = `Clinical_Summary_${patientName?.replace(/\s+/g, '_') || 'Patient'}_${new Date().toISOString().split('T')[0]}.pdf`;
        console.log('Saving PDF as:', filename);
        doc.save(filename);
        console.log('PDF export completed successfully!');

        // Show success message
        alert('PDF exported successfully! Check your Downloads folder.');

    } catch (error) {
        console.error('ERROR exporting PDF:', error);
        console.error('Error stack:', error.stack);
        alert(`Failed to export PDF: ${error.message}\n\nCheck the console for details.`);
    }
};
