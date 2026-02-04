import { useState, useEffect, useCallback, useRef } from 'react';
import { Login } from './components/Login';
import { ProjectSelector } from './components/ProjectSelector';
import { Terminal, getTerminalMethods, TerminalRef } from './components/Terminal';
import { ChatInput, ChatInputRef } from './components/ChatInput';
import { useWebSocket, ConnectionStatus } from './hooks/useWebSocket';
import { Project, Session, WSEventResponse } from './types';
import { verifyToken, logout, getSession } from './api';
import './App.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');

  const terminalContainerRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<ChatInputRef>(null);

  // Get terminal methods
  const getTerminal = useCallback((): TerminalRef | null => {
    return getTerminalMethods(terminalContainerRef.current);
  }, []);

  // WebSocket event handler
  const handleWSEvent = useCallback((event: WSEventResponse) => {
    const terminal = getTerminal();
    if (!terminal) return;

    switch (event.type) {
      case 'connected':
        terminal.writeSystem(`Connected to ${event.project_name}`);
        terminal.writeSystem(`Working directory: ${event.working_dir}`);
        break;

      case 'session_created':
        terminal.writeSystem(`New session created: ${event.title || 'Untitled'}`);
        if (event.session_id && typeof event.session_id === 'number') {
          setCurrentSession(prev => prev ? { ...prev, id: event.session_id as number } : null);
        }
        break;

      case 'prompt_received':
        setIsProcessing(true);
        break;

      case 'system':
        if (event.subtype === 'init') {
          terminal.writeSystem(`Claude session: ${event.session_id}`);
        } else if (event.subtype === 'result') {
          terminal.writeCost(event.cost_usd || 0);
        }
        break;

      case 'assistant':
        if (event.subtype === 'text' && event.content) {
          terminal.writeAssistant(event.content);
        } else if (event.subtype === 'tool_use') {
          terminal.writeTool(event.tool_name || 'unknown', event.tool_input);
        }
        break;

      case 'user':
        if (event.subtype === 'tool_result') {
          terminal.writeToolResult(event.tool_result || '', event.is_error);
        }
        break;

      case 'complete':
        setIsProcessing(false);
        break;

      case 'error':
        terminal.writeError(event.message || 'Unknown error');
        setIsProcessing(false);
        break;
    }
  }, [getTerminal]);

  // WebSocket connection
  const { status, sendPrompt } = useWebSocket({
    projectId: currentProject?.id || null,
    onEvent: handleWSEvent,
    onStatusChange: setConnectionStatus,
  });

  // Check authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      const valid = await verifyToken();
      setIsAuthenticated(valid);
      setIsCheckingAuth(false);
    };
    checkAuth();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K: Focus input
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        chatInputRef.current?.focus();
      }
      // Cmd/Ctrl + N: New session
      if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault();
        handleNewSession();
      }
      // Cmd/Ctrl + L: Clear terminal
      if ((e.metaKey || e.ctrlKey) && e.key === 'l') {
        e.preventDefault();
        getTerminal()?.clear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [getTerminal]);

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    await logout();
    setIsAuthenticated(false);
    setCurrentProject(null);
    setCurrentSession(null);
  };

  const handleSelectProject = (project: Project) => {
    setCurrentProject(project);
    setCurrentSession(null);
    getTerminal()?.clear();
    getTerminal()?.writeSystem(`Selected project: ${project.name}`);
  };

  const handleSelectSession = async (session: Session | null) => {
    setCurrentSession(session);
    if (session && currentProject) {
      // Load session messages
      try {
        const fullSession = await getSession(currentProject.id, session.id);
        const terminal = getTerminal();
        if (terminal) {
          terminal.clear();
          terminal.writeSystem(`Loaded session: ${session.title || 'Untitled'}`);
          // Replay messages
          for (const msg of fullSession.messages) {
            if (msg.role === 'user') {
              terminal.writeUser(msg.content);
            } else if (msg.role === 'assistant') {
              terminal.writeAssistant(msg.content);
            } else if (msg.role === 'tool') {
              terminal.writeTool(msg.tool_name || 'tool', msg.tool_input);
            } else if (msg.role === 'tool_result') {
              terminal.writeToolResult(msg.tool_output || msg.content, msg.is_error);
            } else if (msg.role === 'error') {
              terminal.writeError(msg.content);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load session:', err);
      }
    }
  };

  const handleNewSession = () => {
    setCurrentSession(null);
    getTerminal()?.clear();
    if (currentProject) {
      getTerminal()?.writeSystem(`Ready for new session in ${currentProject.name}`);
    }
  };

  const handleSendPrompt = (prompt: string) => {
    if (!currentProject || status !== 'connected') {
      getTerminal()?.writeError('Not connected to a project');
      return;
    }

    getTerminal()?.writeUser(prompt);
    const sent = sendPrompt(prompt, currentSession?.id);
    if (!sent) {
      getTerminal()?.writeError('Failed to send prompt');
    }
  };

  // Show loading while checking auth
  if (isCheckingAuth) {
    return (
      <div className="app loading">
        <div className="loading-text">Loading...</div>
      </div>
    );
  }

  // Show login if not authenticated
  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  // Main app
  return (
    <div className="app">
      <ProjectSelector
        currentProject={currentProject}
        currentSession={currentSession}
        onSelectProject={handleSelectProject}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
      />
      <main className="main-content">
        <header className="app-header">
          <div className="header-left">
            <h1>Claude Code</h1>
            {currentProject && (
              <span className="current-project">{currentProject.name}</span>
            )}
          </div>
          <div className="header-right">
            <span className={`connection-status ${connectionStatus}`}>
              {connectionStatus === 'connected' ? '●' : '○'} {connectionStatus}
            </span>
            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>
        <div className="terminal-section" ref={terminalContainerRef}>
          <Terminal />
        </div>
        <ChatInput
          ref={chatInputRef}
          onSend={handleSendPrompt}
          disabled={isProcessing || status !== 'connected'}
          projectName={currentProject?.name}
          placeholder={
            !currentProject
              ? 'Select a project first...'
              : status !== 'connected'
                ? 'Connecting...'
                : undefined
          }
        />
      </main>
    </div>
  );
}

export default App;
