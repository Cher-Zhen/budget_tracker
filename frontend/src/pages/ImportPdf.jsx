import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import API from '../api';

export default function ImportPdf() {
  const navigate = useNavigate();
  const { dark } = useTheme();
  const fileRef = useRef(null);

  // step: 'upload' | 'analyzing' | 'preview' | 'importing' | 'done'
  const [step, setStep] = useState('upload');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState([]);
  const [parseErrors, setParseErrors] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const base = 'min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100';
  const card = 'bg-white dark:bg-gray-800 rounded-xl shadow p-6';

  const handleFileChange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a .pdf file');
      return;
    }
    setFile(f);
    setError('');
    handlePreview(f);
  };

  const handlePreview = async (f) => {
    const fileToUse = f || file;
    if (!fileToUse) return;
    setStep('analyzing');
    setError('');
    try {
      const form = new FormData();
      form.append('file', fileToUse);
      const res = await API.post('/import/pdf/preview', form);
      if (res.data.error) {
        setError(res.data.error);
        setStep('upload');
        return;
      }
      setPreview(res.data.preview || []);
      setParseErrors(res.data.errors || []);
      setStep('preview');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to analyze PDF. Is your Mistral API key configured?');
      setStep('upload');
    }
  };

  const handleConfirm = async () => {
    setStep('importing');
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await API.post('/import/pdf/confirm', form);
      if (res.data.error) {
        setError(res.data.error);
        setStep('preview');
        return;
      }
      setResult(res.data);
      setStep('done');
    } catch (err) {
      setError(err.response?.data?.error || 'Import failed');
      setStep('preview');
    }
  };

  const stepIndex = { upload: 0, analyzing: 1, preview: 2, importing: 2, done: 3 };
  const stepLabels = ['Upload', 'Analyze', 'Preview', 'Done'];

  return (
    <div className={base}>
      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <svg className="w-7 h-7 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              AI-Powered PDF Import
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Upload a bank statement PDF — AI will extract transactions automatically
            </p>
          </div>
        </div>

        {/* Progress steps */}
        <div className="flex items-center gap-2 mb-8">
          {stepLabels.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition
                ${stepIndex[step] === i ? 'bg-blue-600 text-white' :
                  stepIndex[step] > i ? 'bg-green-500 text-white' :
                  'bg-gray-200 dark:bg-gray-700 text-gray-500'}`}>
                {stepIndex[step] > i ? '✓' : i + 1}
              </div>
              <span className={`text-sm hidden sm:block ${stepIndex[step] === i ? 'font-semibold text-blue-600 dark:text-blue-400' : 'text-gray-400'}`}>
                {label}
              </span>
              {i < 3 && <div className="w-8 h-px bg-gray-300 dark:bg-gray-600" />}
            </div>
          ))}
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-300 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* ── STEP 1: UPLOAD ── */}
        {step === 'upload' && (
          <div className={card}>
            <h2 className="text-lg font-semibold mb-2">Upload a bank statement PDF</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              The AI will read your statement and extract all transactions automatically.
              Works best with <strong>digital PDFs</strong> (not scanned images).
            </p>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-12 text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition"
            >
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              <p className="text-gray-600 dark:text-gray-300 font-medium">Click to upload a PDF bank statement</p>
              <p className="text-xs text-gray-400 mt-1">Supports most major bank PDF exports</p>
              <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={handleFileChange} />
            </div>
          </div>
        )}

        {/* ── STEP 2: ANALYZING ── */}
        {step === 'analyzing' && (
          <div className={card + ' text-center py-16'}>
            <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
              <svg className="w-8 h-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-blue-700 dark:text-blue-400 mb-2">AI is analyzing your statement...</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Extracting transactions from <strong>{file?.name}</strong>. This usually takes 5-15 seconds.
            </p>
            <div className="mt-6 flex justify-center">
              <div className="w-48 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full animate-[indeterminate_1.5s_ease-in-out_infinite]" />
              </div>
            </div>
          </div>
        )}

        {/* ── STEP 3: PREVIEW ── */}
        {step === 'preview' && (
          <div className="space-y-4">
            <div className={card}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {preview.length} transactions extracted
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Review the AI's extraction. {parseErrors.length > 0 && `${parseErrors.length} items had issues.`}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => { setStep('upload'); setFile(null); setPreview([]); }}
                    className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                  >
                    Upload Different File
                  </button>
                  <button
                    onClick={handleConfirm}
                    disabled={preview.length === 0}
                    className="px-6 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition cursor-pointer"
                  >
                    Import {preview.length} Transactions
                  </button>
                </div>
              </div>
            </div>

            {/* Security reminder */}
            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg text-xs text-blue-700 dark:text-blue-300 flex items-start gap-2">
              <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>AI extraction may have errors. Please verify the amounts and dates match your bank statement before confirming.</span>
            </div>

            {/* Parse errors */}
            {parseErrors.length > 0 && (
              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl">
                <p className="text-sm font-semibold text-yellow-700 dark:text-yellow-400 mb-2">Items that could not be parsed:</p>
                <ul className="text-xs text-yellow-700 dark:text-yellow-400 space-y-1 list-disc list-inside">
                  {parseErrors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            )}

            {/* Preview table */}
            <div className={card + ' overflow-x-auto'}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-700">
                    <th className="pb-2 pr-4">Date</th>
                    <th className="pb-2 pr-4">Description</th>
                    <th className="pb-2 pr-4">Type</th>
                    <th className="pb-2 pr-4">Category</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 50).map((row, i) => (
                    <tr key={i} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30">
                      <td className="py-2 pr-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">{row.date}</td>
                      <td className="py-2 pr-4 max-w-xs truncate">{row.description}</td>
                      <td className="py-2 pr-4">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          row.type === 'INCOME'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                            : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                        }`}>{row.type}</span>
                      </td>
                      <td className="py-2 pr-4 text-xs text-gray-500 dark:text-gray-400">{row.category || '—'}</td>
                      <td className={`py-2 text-right font-medium ${
                        row.type === 'INCOME' ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'
                      }`}>
                        {row.type === 'INCOME' ? '+' : '-'}${Number(row.amount).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {preview.length > 50 && (
                <p className="text-center text-xs text-gray-400 mt-3">Showing first 50 of {preview.length} items</p>
              )}
            </div>
          </div>
        )}

        {/* ── STEP: IMPORTING ── */}
        {step === 'importing' && (
          <div className={card + ' text-center py-16'}>
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
              <svg className="w-8 h-8 text-green-600 dark:text-green-400 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-green-700 dark:text-green-400 mb-2">Saving transactions...</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Re-analyzing PDF and saving to database.</p>
          </div>
        )}

        {/* ── STEP 4: DONE ── */}
        {step === 'done' && result && (
          <div className={card + ' text-center'}>
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-green-700 dark:text-green-400 mb-2">Import Complete</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-1">
              <strong>{result.imported}</strong> transactions imported from <strong>{file?.name}</strong>
            </p>
            {result.errors?.length > 0 && (
              <p className="text-sm text-yellow-600 dark:text-yellow-400 mb-4">
                {result.errors.length} items were skipped due to errors
              </p>
            )}
            <div className="flex justify-center gap-3 mt-6">
              <button
                onClick={() => { setStep('upload'); setFile(null); setPreview([]); setResult(null); }}
                className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
              >
                Import Another File
              </button>
              <button
                onClick={() => navigate('/dashboard')}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition cursor-pointer"
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
