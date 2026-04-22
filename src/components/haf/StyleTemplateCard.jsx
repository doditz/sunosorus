import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Copy, Check, Star, Pencil, Trash2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function StyleTemplateCard({ template, onLoad, onEdit, onDelete, onToggleFavorite }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(template.style_prompt || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="bg-neon-surface/60 border border-neon-cyan/40 rounded-sm p-3 space-y-2 hover:border-neon-cyan/70 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => onToggleFavorite(template)}
              className={cn(
                'shrink-0',
                template.favorite ? 'text-neon-warm neon-glow-orange' : 'text-neon-muted hover:text-neon-warm'
              )}
              title={template.favorite ? 'Unfavorite' : 'Favorite'}
            >
              <Star className={cn('w-3.5 h-3.5', template.favorite && 'fill-current')} />
            </button>
            <span className="text-sm font-mono text-neon-text font-semibold truncate">{template.title}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-neon-muted flex-wrap">
            {template.genre && <span className="text-neon-cyan">{template.genre}</span>}
            {template.era && <span>· {template.era}</span>}
            {template.bpm ? <span className="text-neon-green">· {template.bpm} BPM</span> : null}
            {template.use_count > 0 && <span>· used ×{template.use_count}</span>}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => onEdit(template)} className="h-7 w-7 flex items-center justify-center rounded-sm text-neon-muted hover:text-neon-cyan hover:border-neon-cyan/40 border border-transparent" title="Edit">
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => onDelete(template)} className="h-7 w-7 flex items-center justify-center rounded-sm text-neon-muted hover:text-neon-burn hover:border-neon-burn/40 border border-transparent" title="Delete">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <pre className="text-[11px] font-mono text-neon-green whitespace-pre-wrap break-words bg-neon-bg/60 border border-neon-cyan/20 rounded-sm p-2 max-h-24 overflow-y-auto">
{template.style_prompt}
      </pre>

      {template.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {template.tags.slice(0, 8).map((t, i) => (
            <span key={i} className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm bg-neon-bg border border-neon-cyan/30 text-neon-cyan">
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <Button
          size="sm"
          onClick={() => onLoad(template)}
          className="flex-1 bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green h-7 text-[10px] font-mono"
        >
          <Upload className="w-3 h-3 mr-1.5" /> LOAD INTO BUILDER
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={copy}
          className="text-neon-muted hover:text-neon-cyan h-7 px-2 text-[10px] font-mono border border-neon-cyan/30"
        >
          {copied ? <Check className="w-3 h-3 text-neon-ok" /> : <Copy className="w-3 h-3" />}
        </Button>
      </div>
    </div>
  );
}