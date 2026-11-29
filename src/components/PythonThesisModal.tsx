import React, { useState } from 'react';
import { THESIS_PYTHON_FILES } from '../data/thesisPythonFiles';

interface PythonThesisModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PythonThesisModal: React.FC<PythonThesisModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentFile = THESIS_PYTHON_FILES[selectedFileIndex];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([currentFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const name = currentFile.filename.split('/').pop() || 'file.txt';
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAllBundle = () => {
    let bundle = `# DFIMS MASTERS THESIS COMPLETE SOURCE CODE BUNDLE\n# Generated: ${new Date().toISOString()}\n\n`;
    THESIS_PYTHON_FILES.forEach((f) => {
      bundle += `\n# =============================================================================\n`;
      bundle += `# FILE: ${f.filename}\n`;
      bundle += `# CATEGORY: ${f.category} - ${f.description}\n`;
      bundle += `# =============================================================================\n\n`;
      bundle += f.code + `\n\n`;
    });

    const blob = new Blob([bundle], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dfims_masters_thesis_complete_source.py';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1c1c1c]/60 backdrop-blur-[2px]">
      <div className="bg-[#fdfcf8] border border-[#1c1c1c] w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex flex-wrap items-baseline justify-between gap-4 p-6 border-b border-[#1c1c1c]/15 bg-white">
          <div>
            <span className="v6-section-tag !mb-1">
              § Masters Thesis Repository · Python / FastAPI / PuLP / Streamlit
            </span>
            <h2 className="font-serif italic font-light text-3xl sm:text-4xl text-[#1c1c1c]">
              Complete Python Reference Implementation
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={handleDownloadAllBundle} className="v6-btn-accent !py-2 !px-4">
              Download Full Archive (.py)
            </button>
            <button type="button" onClick={onClose} className="v6-btn !py-2 !px-4">
              Close
            </button>
          </div>
        </div>

        {/* Body: Left Index + Right Code Canvas */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-72 bg-[#fdfcf8] border-b md:border-b-0 md:border-r border-[#1c1c1c]/15 p-5 overflow-y-auto space-y-1.5 shrink-0">
            <span className="v6-metric-label pb-2 border-b border-[#1c1c1c]/12 mb-2">
              Repository Modules ({THESIS_PYTHON_FILES.length})
            </span>

            {THESIS_PYTHON_FILES.map((file, idx) => {
              const isSelected = idx === selectedFileIndex;
              return (
                <button
                  key={file.filename}
                  type="button"
                  onClick={() => setSelectedFileIndex(idx)}
                  className={`w-full text-left p-2.5 border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1c1c1c] text-[#fdfcf8] border-[#1c1c1c]'
                      : 'bg-white text-[#1c1c1c] border-[#1c1c1c]/12 hover:border-[#1c1c1c]'
                  }`}
                >
                  <div className="font-mono text-xs truncate">{file.filename}</div>
                  <div
                    className={`font-serif italic text-sm truncate mt-0.5 ${
                      isSelected ? 'text-[#bc4b33]' : 'text-[#1c1c1c]/55'
                    }`}
                  >
                    {file.category}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Code Viewer */}
          <div className="flex-1 flex flex-col bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-[#1c1c1c]/15 bg-[#fdfcf8]">
              <div className="text-sm">
                <strong className="font-mono text-xs text-[#1c1c1c]">{currentFile.filename}</strong>
                <span className="text-[#1c1c1c]/40"> — </span>
                <span className="italic text-[#1c1c1c]/70">{currentFile.description}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="v6-btn !py-1.5 !px-3.5 !text-[0.62rem]"
                >
                  {copied ? 'Copied' : 'Copy Source'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSingle}
                  className="v6-btn-solid !py-1.5 !px-3.5 !text-[0.62rem]"
                >
                  Download File
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-[#1c1c1c] text-[#fdfcf8] font-mono text-xs leading-relaxed">
              <pre className="whitespace-pre">{currentFile.code}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
