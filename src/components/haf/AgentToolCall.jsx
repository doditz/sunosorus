import React, { useState } from 'react';
import { Loader2, Check, X, ChevronRight, ChevronDown } from 'lucide-react';

const FAILED = /failed|error/i;

export default function AgentToolCall({ toolCall }) {
  const [expanded, setExpanded] = useState(false);
  const status = toolCall.status || '';
  const running = ['pending', 'running', 'in_progress'].includes(status);

  let parsedResults = toolCall.results;
  if (typeof parsedResults === 'string') {
    try { parsedResults = JSON.parse(parsedResults); } catch { /* keep raw */ }
  }
  const failed = ['failed', 'error'].includes(status)
    || (typeof toolCall.results === 'string' && FAILED.test(toolCall.results))
    || (parsedResults && parsedResults.success === false);

  const proj = toolCall.display_projection;
  const hideDetails = proj?.hide_details && proj?.details_redacted;
  const label = hideDetails
    ? (running ? proj.active_label : failed ? proj.error_label : proj.label)
    : toolCall.name;

  return (
    <div className="mt-2 text-[10px] font-mono">
      <button
        onClick={() => !hideDetails && setExpanded(!expanded)}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-sm border ${
          failed ? 'border-neon-danger text-red-400' : 'border-neon-cyan/30 text-neon-cyan'
        }`}
      >
        {running ? <Loader2 className="w-3 h-3 animate-spin" />
          : failed ? <X className="w-3 h-3" />
          : <Check className="w-3 h-3 text-neon-green" />}
        <span>{label}</span>
        {!hideDetails && (expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />)}
      </button>
      {expanded && !hideDetails && (
        <pre className="mt-1 p-2 bg-neon-bg border border-neon-cyan/20 rounded-sm overflow-x-auto text-neon-muted max-h-40 overflow-y-auto whitespace-pre-wrap">
          {toolCall.arguments_string ? `ARGS: ${toolCall.arguments_string}\n` : ''}
          {parsedResults ? `RESULT: ${typeof parsedResults === 'string' ? parsedResults : JSON.stringify(parsedResults, null, 2)}` : ''}
        </pre>
      )}
    </div>
  );
}