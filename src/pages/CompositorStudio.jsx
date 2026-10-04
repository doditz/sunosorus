import React, { useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import Sidebar from '@/components/haf/Sidebar';
import MobileNav from '@/components/haf/MobileNav';
import ChatAssistant from './ChatAssistant';
import AgentChat from './AgentChat';
import PromptBuilder from './PromptBuilder';
import SavedPrompts from './SavedPrompts';
import ReferenceGuide from './ReferenceGuide';
import MemoryBank from './MemoryBank';
import Dashboard from './Dashboard';
import StyleLibrary from './StyleLibrary';
import GenerationHistory from './GenerationHistory';
import SystemDiag from './SystemDiag';
import AppSettings from './AppSettings';
import AdminNotificationBanner from '@/components/haf/AdminNotificationBanner';

export default function CompositorStudio() {
  const [active, setActive] = useState('chat');
  const [builderPreset, setBuilderPreset] = useState(null);
  const isMobile = useIsMobile();

  const loadTemplate = (template) => {
    // Bump preset ref so the Builder re-hydrates even if the same template is loaded twice.
    setBuilderPreset({ template, _ts: Date.now() });
    setActive('builder');
  };

  return (
    <div className="relative h-screen w-screen flex flex-col bg-neon-bg text-neon-text overflow-hidden">
      <AdminNotificationBanner onOpen={() => setActive('diag')} />
      <div className="flex-1 flex min-h-0">
      {!isMobile && <Sidebar active={active} onChange={setActive} />}
      <main className="flex-1 flex flex-col min-w-0">
        {active === 'chat' && <ChatAssistant />}
        {active === 'agent' && <AgentChat />}
        {active === 'builder' && <PromptBuilder preset={builderPreset} />}
        {active === 'library' && <StyleLibrary onLoadTemplate={loadTemplate} />}
        {active === 'dashboard' && <Dashboard />}
        {active === 'memory' && <MemoryBank />}
        {active === 'saved' && <SavedPrompts />}
        {active === 'history' && <GenerationHistory />}
        {active === 'diag' && <SystemDiag />}
        {active === 'guide' && <ReferenceGuide />}
        {active === 'settings' && <AppSettings />}
      </main>
      </div>
      {isMobile && <MobileNav active={active} onChange={setActive} />}
    </div>
  );
}