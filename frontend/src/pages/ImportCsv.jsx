import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import API from '../api';

const REQUIRED_FIELDS = [
  { key: 'dateCol', label: 'Date Column', required: true },
  { key: 'descCol', label: 'Description Column', required: true },
  { key: 'amountCol', label: 'Amount Column', required: true },
  { key: 'typeCol', label: 'Type Column (optional)', required: false },
  { key: 'categoryCol', label: 'Category Column (optional)', required: false },
];

// Tries to auto-detect which header maps to which field
function autoDetect(headers) {
  const find = (keywords) =>
    headers.find(h => keywords.some(k => h.toLowerCase().includes(k))) || '';
  return {
    dateCol: find(['date', 'time', 'posted']),
    descCol: find(['desc', 'narration', 'detail', 'memo', 'reference', 'payee']),
    amountCol: find(['amount', 'value', 'debit', 'credit', 'sum']),
    typeCol: find(['type', 'transaction type', 'cr/dr']),
    categoryCol: find(['category', 'tag', 'label']),
  };
}

export default function ImportCsv() {
  const navigate = useNavigate();
  const { dark } = useTheme();
  const fileRef = useRef(null);

  // step: 'upload' | 'map' | 'preview' | 'done'
  const [step, setStep] = useState('upload');
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({ dateCol: '', descCol: '', amountCol: '', typeCol: '', categoryCol: '' });
  const [preview, setPreview] = useState([]);
  const [parseErrors, setParseErrors] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const base = 'min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100';
  const card = 'bg-white dark:bg-gray-800 rounded-xl shadow p-6';

  // Step 1: Upload file and fetch headers
  const handleFileChange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!f.name.endsWith('.csv')) {
      setError('Please upload a .csv file');
      return;
    }
    setFile(f);
    setError('');
    setLoading(true);
    try {
      const form = new FormData();
      form.append('file', f);
      const res = await API.post('/import/csv/headers', form);
      const fetchedHeaders = res.data.headers || [];
      setHeaders(fetchedHeaders);
      setMapping(autoDetect(fetchedHeaders));
      setStep('map');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to read CSV headers');
    }
    setLoading(false);
  };

  // Step 2: Get preview of parsed rows
  const handlePreview = async () => {
    if (!mapping.dateCol || !mapping.descCol || !mapping.amountCol) {
      setError('Date, Description, and Amount columns are required');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      Object.entries(mapping).forEach(([k, v]) => { if (v) form.append(k, v); });
      const res = await API.post('/import/csv/preview', form);
      setPreview(res.data.preview || []);
      setParseErrors(res.data.errors || []);
      setStep('preview');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to preview CSV');
    }
    setLoading(false);
  };

  // Step 3: Confirm and import
  const handleConfirm = async () => {
    setLoading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      Object.entries(mapping).forEach(([k, v]) => { if (v) form.append(k, v); });
      const res = await API.post('/import/csv/confirm', form);
      setResult(res.data);
      setStep('done');
    } catch (err) {
      setError(err.response?.data?.error || 'Import failed');
    }
    setLoading(false);
  };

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
            <h1 className="text-2xl font-bold">Import Transactions</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Upload a CSV bank statement to bulk-import transactions</p>
          </div>
        </div>

        {/* Progress steps */}
        <div className="flex items-center gap-2 mb-8">
          {['upload', 'map', 'preview', 'done'].map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition
                ${step === s ? 'bg-indigo-600 text-white' :
                  ['upload','map','preview','done'].indexOf(step) > i ? 'bg-green-500 text-white' :
                  'bg-gray-200 dark:bg-gray-700 text-gray-500'}`}>
                {['upload','map','preview','done'].indexOf(step) > i ? '✓' : i + 1}
              </div>
              <span className={`text-sm hidden sm:block ${step === s ? 'font-semibold text-indigo-600 dark:text-indigo-400' : 'text-gray-400'}`}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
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
            <h2 className="text-lg font-semibold mb-2">Upload your bank statement CSV</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Most banks let you export your transaction history as a CSV file.
              Look for "Export" or "Download" in your online banking portal.
            </p>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-12 text-center cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition"
            >
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="text-gray-600 dark:text-gray-300 font-medium">Click to upload a CSV file</p>
              <p className="text-xs text-gray-400 mt-1">Supported: .csv files from any bank</p>
              <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
            </div>
            {loading && <p className="text-center text-sm text-gray-500 mt-4">Reading file headers...</p>}
          </div>
        )}

        {/* ── STEP 2: MAP COLUMNS ── */}
        {step === 'map' && (
          <div className={card}>
            <h2 className="text-lg font-semibold mb-1">Map CSV columns</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              We detected <strong>{headers.length}</strong> columns in <strong>{file?.name}</strong>.
              Match each field to the correct column. Required fields are marked with *.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mb-6">
              {REQUIRED_FIELDS.map(({ key, label, required }) => (
                <div key={key}>
                  <label className="block text-sm font-medium mb-1">
                    {label} {required && <span className="text-red-500">*</span>}
                  </label>
                  <select
                    value={mapping[key]}
                    onChange={e => setMapping(m => ({ ...m, [key]: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 focus:ring-2 focus:ring-indigo-400 outline-none text-sm"
                  >
                    <option value="">{required ? 'Select column...' : 'None (skip)'}</option>
                    {headers.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>

            {/* Sample data preview */}
            <div className="mb-6">
              <p className="text-sm font-medium mb-2 text-gray-500 dark:text-gray-400">CSV headers detected:</p>
              <div className="flex flex-wrap gap-2">
                {headers.map(h => (
                  <span key={h} className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-xs font-mono">{h}</span>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setStep('upload'); setFile(null); setHeaders([]); }}
                className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
              >
                Back
              </button>
              <button
                onClick={handlePreview}
                disabled={loading}
                className="px-6 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition cursor-pointer"
              >
                {loading ? 'Parsing...' : 'Preview Import'}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: PREVIEW ── */}
        {step === 'preview' && (
          <div className="space-y-4">
            {/* Summary */}
            <div className={card}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Preview — {preview.length} transactions ready</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Review before importing. {parseErrors.length > 0 && `${parseErrors.length} rows had issues and will be skipped.`}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setStep('map')}
                    className="px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleConfirm}
                    disabled={loading || preview.length === 0}
                    className="px-6 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50 transition cursor-pointer"
                  >
                    {loading ? 'Importing...' : `Import ${preview.length} Transactions`}
                  </button>
                </div>
              </div>
            </div>

            {/* Parse errors */}
            {parseErrors.length > 0 && (
              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl">
                <p className="text-sm font-semibold text-yellow-700 dark:text-yellow-400 mb-2">Rows that could not be parsed (will be skipped):</p>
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
                <p className="text-center text-xs text-gray-400 mt-3">Showing first 50 of {preview.length} rows</p>
              )}
            </div>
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
              <strong>{result.imported}</strong> transactions imported successfully
            </p>
            {result.errors?.length > 0 && (
              <p className="text-sm text-yellow-600 dark:text-yellow-400 mb-4">
                {result.errors.length} rows were skipped due to errors
              </p>
            )}
            <div className="flex justify-center gap-3 mt-6">
              <button
                onClick={() => { setStep('upload'); setFile(null); setHeaders([]); setResult(null); }}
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
