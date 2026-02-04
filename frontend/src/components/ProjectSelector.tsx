import { useState, useEffect, useCallback } from 'react';
import { Project, DirectoryItem, Session } from '../types';
import { listProjects, createProject, listDirectories, listSessions, deleteSession } from '../api';
import './ProjectSelector.css';

interface ProjectSelectorProps {
  currentProject: Project | null;
  currentSession: Session | null;
  onSelectProject: (project: Project) => void;
  onSelectSession: (session: Session | null) => void;
  onNewSession: () => void;
}

type View = 'projects' | 'sessions' | 'add-project';

export function ProjectSelector({
  currentProject,
  currentSession,
  onSelectProject,
  onSelectSession,
  onNewSession,
}: ProjectSelectorProps) {
  const [view, setView] = useState<View>('projects');
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [directories, setDirectories] = useState<DirectoryItem[]>([]);
  const [currentPath, setCurrentPath] = useState('');
  const [newProjectName, setNewProjectName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load projects
  const loadProjects = useCallback(async () => {
    try {
      const data = await listProjects();
      setProjects(data);
    } catch (err) {
      setError('Failed to load projects');
    }
  }, []);

  // Load sessions for current project
  const loadSessions = useCallback(async () => {
    if (!currentProject) return;
    try {
      const data = await listSessions(currentProject.id);
      setSessions(data);
    } catch (err) {
      setError('Failed to load sessions');
    }
  }, [currentProject]);

  // Load directories
  const loadDirectories = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await listDirectories(path);
      setDirectories(data.items.filter(item => item.is_directory));
      setCurrentPath(path);
    } catch (err) {
      setError('Failed to load directories');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (currentProject && view === 'sessions') {
      loadSessions();
    }
  }, [currentProject, view, loadSessions]);

  const handleSelectProject = (project: Project) => {
    onSelectProject(project);
    onSelectSession(null);
    setView('sessions');
    loadSessions();
  };

  const handleSelectSession = (session: Session) => {
    onSelectSession(session);
  };

  const handleDeleteSession = async (session: Session) => {
    if (!currentProject) return;
    if (!confirm(`Delete session "${session.title || 'Untitled'}"?`)) return;

    try {
      await deleteSession(currentProject.id, session.id);
      setSessions(prev => prev.filter(s => s.id !== session.id));
      if (currentSession?.id === session.id) {
        onSelectSession(null);
      }
    } catch (err) {
      setError('Failed to delete session');
    }
  };

  const handleStartAddProject = () => {
    setView('add-project');
    loadDirectories('');
  };

  const handleNavigateDirectory = (dir: DirectoryItem) => {
    loadDirectories(dir.path);
    setNewProjectName(dir.name);
  };

  const handleNavigateUp = () => {
    const parentPath = currentPath.split('/').slice(0, -1).join('/');
    loadDirectories(parentPath);
  };

  const handleCreateProject = async () => {
    if (!currentPath || !newProjectName) return;
    setLoading(true);
    setError(null);

    try {
      const project = await createProject({
        name: newProjectName,
        path: currentPath,
      });
      setProjects(prev => [...prev, project]);
      setView('projects');
      setCurrentPath('');
      setNewProjectName('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const renderProjectList = () => (
    <>
      <div className="selector-header">
        <h3>Projects</h3>
        <button className="add-btn" onClick={handleStartAddProject}>+</button>
      </div>
      <div className="selector-list">
        {projects.length === 0 ? (
          <div className="empty-message">No projects yet. Add one!</div>
        ) : (
          projects.map(project => (
            <div
              key={project.id}
              className={`selector-item ${currentProject?.id === project.id ? 'active' : ''}`}
              onClick={() => handleSelectProject(project)}
            >
              <span className="item-icon">📁</span>
              <div className="item-info">
                <span className="item-name">{project.name}</span>
                <span className="item-path">{project.path}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );

  const renderSessionList = () => (
    <>
      <div className="selector-header">
        <button className="back-btn" onClick={() => setView('projects')}>←</button>
        <h3>{currentProject?.name}</h3>
        <button className="add-btn" onClick={onNewSession}>+</button>
      </div>
      <div className="selector-list">
        {sessions.length === 0 ? (
          <div className="empty-message">No sessions yet. Start chatting!</div>
        ) : (
          sessions.map(session => (
            <div
              key={session.id}
              className={`selector-item ${currentSession?.id === session.id ? 'active' : ''}`}
              onClick={() => handleSelectSession(session)}
            >
              <span className="item-icon">💬</span>
              <div className="item-info">
                <span className="item-name">{session.title || 'Untitled'}</span>
                <span className="item-status">{session.status}</span>
              </div>
              <button
                className="delete-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteSession(session);
                }}
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>
    </>
  );

  const renderAddProject = () => (
    <>
      <div className="selector-header">
        <button className="back-btn" onClick={() => setView('projects')}>←</button>
        <h3>Add Project</h3>
      </div>
      <div className="path-display">
        {currentPath || '(select a directory)'}
      </div>
      <div className="selector-list">
        {currentPath && (
          <div className="selector-item" onClick={handleNavigateUp}>
            <span className="item-icon">📂</span>
            <span className="item-name">..</span>
          </div>
        )}
        {loading ? (
          <div className="loading">Loading...</div>
        ) : (
          directories.map(dir => (
            <div
              key={dir.path}
              className="selector-item"
              onClick={() => handleNavigateDirectory(dir)}
            >
              <span className="item-icon">📁</span>
              <span className="item-name">{dir.name}</span>
            </div>
          ))
        )}
      </div>
      {currentPath && (
        <div className="add-project-form">
          <input
            type="text"
            placeholder="Project name"
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
          />
          <button
            className="create-btn"
            onClick={handleCreateProject}
            disabled={!newProjectName || loading}
          >
            Create
          </button>
        </div>
      )}
    </>
  );

  return (
    <aside className="project-selector">
      {error && <div className="error-banner">{error}</div>}
      {view === 'projects' && renderProjectList()}
      {view === 'sessions' && renderSessionList()}
      {view === 'add-project' && renderAddProject()}
    </aside>
  );
}
