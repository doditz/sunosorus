import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export default function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = 'CONFIRM', onConfirm, destructive = true }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-neon-surface border-neon-cyan/50 text-neon-text font-mono">
        <DialogHeader>
          <DialogTitle className="text-neon-cyan uppercase tracking-widest text-sm">{title}</DialogTitle>
          <DialogDescription className="text-neon-muted text-xs">{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 mt-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-neon-muted text-neon-muted hover:bg-neon-bg font-mono text-xs"
          >
            CANCEL
          </Button>
          <Button
            onClick={() => { onConfirm?.(); onOpenChange(false); }}
            className={destructive
              ? 'bg-neon-danger/20 hover:bg-neon-danger/40 text-neon-burn border border-neon-burn font-mono text-xs'
              : 'bg-neon-green/10 hover:bg-neon-green/20 text-neon-green border border-neon-green font-mono text-xs'}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}