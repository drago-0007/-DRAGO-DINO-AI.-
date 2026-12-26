import React from 'react';

interface CodeViewerProps {
  code: string;
  language: string;
}

const KOTLIN_KEYWORDS = new Set([
  'package', 'import', 'class', 'data', 'enum', 'object', 'interface', 'fun',
  'val', 'var', 'private', 'internal', 'public', 'override', 'companion', 'const',
  'return', 'if', 'else', 'when', 'for', 'while', 'in', 'is', 'as', 'try', 'catch',
  'finally', 'throw', 'null', 'true', 'false', 'this', 'super', 'by', 'typealias',
  'suspend', 'sealed', 'abstract', 'open', 'lateinit', 'out',
]);

function renderKotlinLine(line: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('#')) {
    return <span className="text-slate-400 italic">{line}</span>;
  }

  const tokens: React.ReactNode[] = [];
  const pattern = /("(?:\\.|[^"\\])*")|(\/\/.*$)|(@[A-Za-z_][A-Za-z0-9_]*)|\b([A-Za-z_][A-Za-z0-9_]*)\b|(\b\d+(?:\.\d+)?[fFL]?\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(<span key={key++}>{line.slice(lastIndex, match.index)}</span>);
    }

    const [full, strLit, comment, annotation, word, num] = match;
    if (strLit) {
      tokens.push(<span key={key++} className="text-emerald-700">{full}</span>);
    } else if (comment) {
      tokens.push(<span key={key++} className="text-slate-400 italic">{full}</span>);
    } else if (annotation) {
      tokens.push(<span key={key++} className="text-amber-700">{full}</span>);
    } else if (word && KOTLIN_KEYWORDS.has(word)) {
      tokens.push(<span key={key++} className="text-teal-700 font-medium">{full}</span>);
    } else if (word && /^[A-Z][A-Za-z0-9_]*$/.test(word)) {
      tokens.push(<span key={key++} className="text-sky-800">{full}</span>);
    } else if (num) {
      tokens.push(<span key={key++} className="text-indigo-700">{full}</span>);
    } else {
      tokens.push(<span key={key++}>{full}</span>);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(<span key={key++}>{line.slice(lastIndex)}</span>);
  }
  return tokens;
}

function renderXmlLine(line: string): React.ReactNode {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('<!--') || trimmed.endsWith('-->')) {
    return <span className="text-slate-400 italic">{line}</span>;
  }

  const tokens: React.ReactNode[] = [];
  const pattern = /(<\/?[A-Za-z0-9_.:-]+|\/?>)|([a-zA-Z0-9_.:-]+=)|("(?:\\.|[^"\\])*")/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(<span key={key++}>{line.slice(lastIndex, match.index)}</span>);
    }
    const [full, tag, attr, val] = match;
    if (tag) {
      tokens.push(<span key={key++} className="text-teal-700 font-medium">{full}</span>);
    } else if (attr) {
      tokens.push(<span key={key++} className="text-sky-800">{full}</span>);
    } else if (val) {
      tokens.push(<span key={key++} className="text-emerald-700">{full}</span>);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(<span key={key++}>{line.slice(lastIndex)}</span>);
  }
  return tokens;
}

export function CodeViewer({ code, language }: CodeViewerProps) {
  const lines = code.replace(/\n$/, '').split('\n');

  return (
    <div className="overflow-x-auto bg-white text-[13px] leading-[1.6] font-mono">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => (
            <tr key={idx} className="hover:bg-slate-50">
              <td className="w-12 select-none border-r border-slate-100 px-3 py-0 text-right text-slate-400 tabular-nums align-top">
                {idx + 1}
              </td>
              <td className="whitespace-pre px-4 py-0 text-slate-800">
                {language === 'kotlin' || language === 'gradle'
                  ? renderKotlinLine(line)
                  : language === 'xml'
                    ? renderXmlLine(line)
                    : line}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
