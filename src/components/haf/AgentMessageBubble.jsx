import React from 'react';
import ReactMarkdown from 'react-markdown';
import AgentToolCall from './AgentToolCall';

export default function AgentMessageBubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div className={isUser ? 'flex justify-end' : 'flex justify-start'}>
      <div className={`max-w-[80%] rounded-sm px-4 py-2.5 text-xs border ${
        isUser
          ? 'bg-neon-green/10 border-neon-green/40 text-neon-text font-mono'
          : 'bg-neon-surface/60 border-neon-cyan/40 text-neon-text'
      }`}>
        {message.content && (isUser
          ? <p className="whitespace-pre-wrap">{message.content}</p>
          : <ReactMarkdown className="prose prose-sm prose-invert max-w-none text-xs">{message.content}</ReactMarkdown>)}
        {message.tool_calls?.map((tc, i) => <AgentToolCall key={i} toolCall={tc} />)}
      </div>
    </div>
  );
}