import React, { useState } from 'react';
import Sidebar from '@/components/haf/Sidebar';
import ChatAssistant from './ChatAssistant';
import PromptBuilder from './PromptBuilder';
import SavedPrompts from './SavedPrompts';
import ReferenceGuide from './ReferenceGuide';
import MemoryBank from './MemoryBank';
import Dashboard from './Dashboard';

export default function CompositorStudio() {
  const [active, setActive] = useState('builder');

  return (
    <div className="h-screen w-screen flex bg-neon-bg text-neon-text overflow-hidden">
      <Sidebar active={active} onChange={setActive} />
      <main className="flex-1 flex flex-col min-w-0">
        {active === 'chat' && <ChatAssistant />}
        {active === 'builder' && <PromptBuilder />}
        {active === 'dashboard' && <Dashboard />}
        {active === 'memory' && <MemoryBank />}
        {active === 'saved' && <SavedPrompts />}
        {active === 'guide' && <ReferenceGuide />}
      </main>
    </div>
  );
}