import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle,
  Clock,
  Download,
  FileText,
  Lightbulb,
  TrendingUp,
} from 'lucide-react';
import { api } from '../context/AuthContext';
import GlassCard from '../components/GlassCard';

const RecommendationsPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notesByTopic, setNotesByTopic] = useState({});
  const [notesLoading, setNotesLoading] = useState({});
  const [notesErrors, setNotesErrors] = useState({});

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get('/analytics/dashboard');
        setData(response.data);
      } catch (err) {
        console.error('Error fetching recommendations:', err);
        setErrorMsg('Failed to load study recommendations.');
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const generateNotes = async (topic) => {
    setNotesLoading((current) => ({ ...current, [topic]: true }));
    setNotesErrors((current) => ({ ...current, [topic]: '' }));
    try {
      const response = await api.get(`/analytics/flash-notes/${encodeURIComponent(topic)}`);
      setNotesByTopic((current) => ({ ...current, [topic]: response.data }));
    } catch (err) {
      const message = err.response?.data?.message || 'Could not generate flash notes.';
      setNotesErrors((current) => ({ ...current, [topic]: message }));
    } finally {
      setNotesLoading((current) => ({ ...current, [topic]: false }));
    }
  };

  const downloadNotes = async (notes) => {
    try {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 18;
      const textWidth = pageWidth - margin * 2;
      let y = 22;

      const writeBlock = (text, { size = 11, bold = false, color = [51, 65, 85], gap = 3, indent = 0 } = {}) => {
        pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        pdf.setFontSize(size);
        pdf.setTextColor(...color);
        const lines = pdf.splitTextToSize(String(text), textWidth - indent);
        lines.forEach((line) => {
          if (y + size * 0.45 > pageHeight - margin) {
            pdf.addPage();
            y = margin;
          }
          pdf.text(line, margin + indent, y);
          y += size * 0.48;
        });
        y += gap;
      };

      pdf.setFillColor(79, 70, 229);
      pdf.rect(0, 0, pageWidth, 10, 'F');
      writeBlock(notes.topic, { size: 20, bold: true, color: [49, 46, 129], gap: 2 });
      writeBlock(`Flash Notes | Latest quiz score: ${notes.score}%`, { size: 11, color: [100, 116, 139], gap: 8 });

      notes.notes.forEach((note) => {
        writeBlock(note.concept, { size: 14, bold: true, color: [67, 56, 202], gap: 2 });
        writeBlock(note.summary, { size: 11 });
        (note.keyPoints || []).forEach((point) => {
          writeBlock(`- ${point}`, { size: 10, color: [71, 85, 105], indent: 4, gap: 2 });
        });
        if (note.example) {
          writeBlock(`Example: ${note.example}`, { size: 10, color: [71, 85, 105], gap: 7 });
        }
      });

      const filename = notes.topic
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();
      pdf.save(`${filename || 'topic'}-flash-notes.pdf`);
    } catch (error) {
      console.error('Flash notes PDF download failed:', error);
      setNotesErrors((current) => ({ ...current, [notes.topic]: 'Could not download the flash notes PDF. Please try again.' }));
    }
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-8rem)] items-center justify-center">
        <div className="h-8 w-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-6">
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
          {errorMsg}
        </div>
      </div>
    );
  }

  const recommendations = data.recommendations || {};
  const lastQuiz = recommendations.lastQuiz;
  const weakTopics = data.weakTopics || [];
  const reinforcementTopics = data.reinforcementTopics || [];
  const strongTopics = data.strongTopics || [];
  const hasQuizHistory = data.totalQuizzesTaken > 0;
  const hasFocusAreas = weakTopics.length > 0 || reinforcementTopics.length > 0;
  const recommendedStudyTime = recommendations.recommendedStudyTime ?? 0;
  const studyPlan = recommendations.studyPlan || [];

  const renderTopicCard = (topic, isPriority) => {
    const notes = notesByTopic[topic.topic];
    return (
      <GlassCard
        key={topic.topic}
        className={`p-5 space-y-3 ${
          isPriority
            ? 'border border-rose-500/10 bg-rose-500/5'
            : 'border border-amber-500/10 bg-amber-500/5'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-base font-bold text-slate-200">{topic.topic}</h4>
          <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded ${
            isPriority
              ? 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
              : 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
          }`}>
            Latest score: {topic.latestScore ?? topic.average}%
          </span>
        </div>
        <p className="text-xs text-slate-400 leading-normal">
          {isPriority
            ? 'Your latest quiz shows this topic needs focused review. Start with the concepts you missed, then try a short practice quiz.'
            : 'You are building a good foundation. Review the concepts you missed and practice to reach mastery.'}
        </p>
        {topic.focusAreas?.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-300">Review these concepts:</p>
            <div className="flex flex-wrap gap-2">
              {topic.focusAreas.map((area) => (
                <span key={area} className="px-2 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 rounded-lg text-[10px] font-semibold">
                  {area}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="pt-2 border-t border-glassborder/50 flex flex-wrap justify-between items-center gap-3">
          <button
            type="button"
            onClick={() => generateNotes(topic.topic)}
            disabled={notesLoading[topic.topic]}
            className="text-xs font-bold text-indigo-400 hover:text-indigo-300 disabled:opacity-50 flex items-center"
          >
            <FileText className="h-4 w-4 mr-1" />
            {notesLoading[topic.topic] ? 'Preparing flash notes...' : 'Create flash notes'}
          </button>
          <Link to="/upload" className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center group">
            <span>Practice this topic</span>
            <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
        {notesErrors[topic.topic] && (
          <p role="alert" className="text-xs text-rose-400">{notesErrors[topic.topic]}</p>
        )}
        {notes && (
          <div className="pt-3 border-t border-glassborder/50 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h5 className="text-sm font-bold text-slate-200">Flash notes for {notes.topic}</h5>
              <button
                type="button"
                onClick={() => downloadNotes(notes)}
                className="shrink-0 text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center"
              >
                <Download className="h-4 w-4 mr-1" />
                Download
              </button>
            </div>
            {notes.notes.map((note, index) => (
              <div key={`${note.concept}-${index}`} className="rounded-lg bg-slate-900/50 p-3 space-y-1.5">
                <p className="text-xs font-bold text-indigo-300">{note.concept}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{note.summary}</p>
                {note.keyPoints?.length > 0 && (
                  <ul className="list-disc list-inside text-xs text-slate-400 space-y-1">
                    {note.keyPoints.map((point, pointIndex) => <li key={`${point}-${pointIndex}`}>{point}</li>)}
                  </ul>
                )}
                {note.example && <p className="text-xs text-slate-400"><span className="font-semibold">Example:</span> {note.example}</p>}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    );
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto animate-fade-up">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-100 font-sans">
          Personalized Study Plan
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Recommendations follow your latest result in each topic, with review notes based on the questions you missed.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          {!hasQuizHistory ? (
            <GlassCard className="flex flex-col items-center justify-center text-center p-10 border border-dashed border-glassborder min-h-[280px]">
              <Lightbulb className="h-12 w-12 text-indigo-400 mb-4" />
              <h2 className="text-lg font-bold text-slate-200">Your plan starts with a quiz</h2>
              <p className="text-slate-400 text-xs mt-2 mb-6">Take a quiz and your results will shape topic recommendations, study time, and flash notes.</p>
              <Link to="/upload" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-neonIndigo">
                Choose learning material
              </Link>
            </GlassCard>
          ) : !hasFocusAreas ? (
            <GlassCard className="flex flex-col items-center justify-center text-center p-10 border border-emerald-500/20 bg-emerald-500/5 min-h-[280px]">
              <CheckCircle className="h-12 w-12 text-emerald-400 mb-4" />
              <h2 className="text-lg font-bold text-slate-200">Excellent work — you’re on track!</h2>
              <p className="text-slate-400 text-xs mt-2">
                Your latest results show strong performance. No topic needs focused remediation right now.
              </p>
            </GlassCard>
          ) : (
            <>
              {weakTopics.length > 0 && (
                <section className="space-y-4">
                  <h3 className="text-lg font-bold text-slate-200 flex items-center space-x-2">
                    <AlertTriangle className="h-5 w-5 text-rose-400" />
                    <span>Priority Focus Areas</span>
                  </h3>
                  <div className="space-y-4">{weakTopics.map((topic) => renderTopicCard(topic, true))}</div>
                </section>
              )}
              {reinforcementTopics.length > 0 && (
                <section className="space-y-4">
                  <h3 className="text-lg font-bold text-slate-200 flex items-center space-x-2">
                    <TrendingUp className="h-5 w-5 text-amber-400" />
                    <span>Keep Building</span>
                  </h3>
                  <div className="space-y-4">{reinforcementTopics.map((topic) => renderTopicCard(topic, false))}</div>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="space-y-4">
          <GlassCard className="border border-white/5 p-6 space-y-6">
            <h3 className="text-base font-bold text-slate-200 flex items-center space-x-2">
              <Clock className="h-5 w-5 text-indigo-400" />
              <span>Daily Practice Target</span>
            </h3>
            <div className="text-center py-4 border-b border-glassborder">
              <span className="text-5xl font-black text-indigo-400">
                {hasQuizHistory ? recommendedStudyTime : '—'}
              </span>
              <span className="text-sm font-bold text-slate-400 block mt-2">Minutes per day</span>
            </div>
            <div className="space-y-4 text-xs text-slate-400 leading-normal">
              <div className="flex items-start space-x-2.5">
                <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <p>
                  {!hasQuizHistory
                    ? 'Complete a quiz to get a study target based on your results.'
                    : studyPlan.length > 0
                      ? `Spend ${recommendedStudyTime} minutes on ${studyPlan[0].topic}, focusing on the concepts listed below.`
                      : 'Your last quiz result is strong. A short 15-minute review helps maintain what you know.'}
                </p>
              </div>
              <div className="flex items-start space-x-2.5">
                <AlertCircle className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
                <p>Revisit missed concepts, then take another quiz to check your progress.</p>
              </div>
            </div>
            {studyPlan.length > 0 && (
              <div className="space-y-3 border-t border-glassborder pt-4">
                <h4 className="text-sm font-bold text-slate-200">
                  Important concepts to study
                </h4>
                <p className="text-[11px] text-slate-400">
                  From your latest {lastQuiz?.topic || 'quiz'} quiz.
                </p>
                {studyPlan.map((item) => (
                  <div key={`${lastQuiz?.date || ''}-${item.topic}`} className="rounded-lg bg-slate-900/50 p-3 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">{item.topic}</span>
                      <span className="shrink-0 text-[11px] font-bold text-indigo-300">
                        {item.studyMinutes} min · {item.score}%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {item.focusAreas.length > 0
                        ? `Study these concepts: ${item.focusAreas.join(', ')}`
                        : item.missedQuestionCount > 0
                          ? `Review the ${item.missedQuestionCount} missed question${item.missedQuestionCount === 1 ? '' : 's'} and their explanations to identify the concepts you need to strengthen.`
                          : 'Concept labels are unavailable for this quiz. Review its questions and learning material before practicing again.'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {strongTopics.length > 0 && (
            <GlassCard className="border border-white/5 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 flex items-center space-x-2">
                <CheckCircle className="h-4 w-4 text-emerald-400" />
                <span>Strong Topics (&ge;75%)</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {strongTopics.map((topic) => (
                  <span key={topic.topic} className="px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg text-[10px] font-bold">
                    {topic.topic} · {topic.latestScore ?? topic.average}%
                  </span>
                ))}
              </div>
            </GlassCard>
          )}
        </aside>
      </div>
    </div>
  );
};

export default RecommendationsPage;
