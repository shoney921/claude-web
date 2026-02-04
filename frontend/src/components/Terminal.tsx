import { useEffect, useRef, useCallback } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import '@xterm/xterm/css/xterm.css';
import './Terminal.css';

// ANSI color codes for styling
const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  // Foreground
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',
  // Bright
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
};

interface TerminalProps {
  onClear?: () => void;
}

export interface TerminalRef {
  writeSystem: (text: string) => void;
  writeAssistant: (text: string) => void;
  writeUser: (text: string) => void;
  writeTool: (toolName: string, input?: Record<string, unknown>) => void;
  writeToolResult: (result: string, isError?: boolean) => void;
  writeError: (text: string) => void;
  writeCost: (cost: number) => void;
  clear: () => void;
  focus: () => void;
}

export function Terminal({ onClear }: TerminalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  // Initialize terminal
  useEffect(() => {
    if (!containerRef.current) return;

    const terminal = new XTerm({
      theme: {
        background: '#1a1a2e',
        foreground: '#eaeaea',
        cursor: '#e94560',
        cursorAccent: '#1a1a2e',
        selectionBackground: '#3a3a5e',
        black: '#000000',
        red: '#e94560',
        green: '#4ade80',
        yellow: '#fbbf24',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: '#ffffff',
        brightBlack: '#6b7280',
        brightRed: '#f87171',
        brightGreen: '#86efac',
        brightYellow: '#fde047',
        brightBlue: '#93c5fd',
        brightMagenta: '#d8b4fe',
        brightCyan: '#67e8f9',
        brightWhite: '#ffffff',
      },
      fontFamily: '"SF Mono", "Monaco", "Inconsolata", "Fira Mono", "Droid Sans Mono", "Source Code Pro", monospace',
      fontSize: 14,
      lineHeight: 1.4,
      cursorBlink: true,
      cursorStyle: 'bar',
      scrollback: 10000,
      convertEol: true,
      disableStdin: true, // Read-only terminal
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();

    terminal.loadAddon(fitAddon);
    terminal.loadAddon(webLinksAddon);

    terminal.open(containerRef.current);
    fitAddon.fit();

    terminalRef.current = terminal;
    fitAddonRef.current = fitAddon;

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
    });
    resizeObserver.observe(containerRef.current);

    // Welcome message
    terminal.writeln(`${COLORS.cyan}${COLORS.bold}╭─────────────────────────────────────╮${COLORS.reset}`);
    terminal.writeln(`${COLORS.cyan}${COLORS.bold}│   Claude Code Web Dashboard         │${COLORS.reset}`);
    terminal.writeln(`${COLORS.cyan}${COLORS.bold}╰─────────────────────────────────────╯${COLORS.reset}`);
    terminal.writeln('');
    terminal.writeln(`${COLORS.gray}Select a project to start...${COLORS.reset}`);
    terminal.writeln('');

    return () => {
      resizeObserver.disconnect();
      terminal.dispose();
    };
  }, []);

  // Expose methods via window for parent component access
  useEffect(() => {
    const methods: TerminalRef = {
      writeSystem: (text: string) => {
        terminalRef.current?.writeln(`${COLORS.gray}${COLORS.dim}[system] ${text}${COLORS.reset}`);
      },
      writeAssistant: (text: string) => {
        // Write assistant text with word wrapping
        const lines = text.split('\n');
        for (const line of lines) {
          terminalRef.current?.writeln(`${COLORS.brightCyan}${line}${COLORS.reset}`);
        }
      },
      writeUser: (text: string) => {
        terminalRef.current?.writeln('');
        terminalRef.current?.writeln(`${COLORS.green}${COLORS.bold}> ${text}${COLORS.reset}`);
        terminalRef.current?.writeln('');
      },
      writeTool: (toolName: string, input?: Record<string, unknown>) => {
        terminalRef.current?.writeln(`${COLORS.yellow}${COLORS.bold}◆ ${toolName}${COLORS.reset}`);
        if (input) {
          const inputStr = JSON.stringify(input, null, 2);
          const lines = inputStr.split('\n');
          for (const line of lines) {
            terminalRef.current?.writeln(`${COLORS.gray}  ${line}${COLORS.reset}`);
          }
        }
      },
      writeToolResult: (result: string, isError = false) => {
        const color = isError ? COLORS.red : COLORS.gray;
        const prefix = isError ? '✗' : '✓';
        const lines = result.split('\n').slice(0, 20); // Limit output lines
        for (const line of lines) {
          terminalRef.current?.writeln(`${color}  ${prefix} ${line}${COLORS.reset}`);
        }
        if (result.split('\n').length > 20) {
          terminalRef.current?.writeln(`${COLORS.gray}  ... (truncated)${COLORS.reset}`);
        }
      },
      writeError: (text: string) => {
        terminalRef.current?.writeln(`${COLORS.red}${COLORS.bold}✗ Error: ${text}${COLORS.reset}`);
      },
      writeCost: (cost: number) => {
        terminalRef.current?.writeln('');
        terminalRef.current?.writeln(`${COLORS.gray}${COLORS.dim}─────────────────────────${COLORS.reset}`);
        terminalRef.current?.writeln(`${COLORS.gray}Cost: $${cost.toFixed(4)}${COLORS.reset}`);
        terminalRef.current?.writeln('');
      },
      clear: () => {
        terminalRef.current?.clear();
        onClear?.();
      },
      focus: () => {
        terminalRef.current?.focus();
      },
    };

    // Store methods on the container element for parent access
    if (containerRef.current) {
      (containerRef.current as HTMLDivElement & { terminalMethods?: TerminalRef }).terminalMethods = methods;
    }
  }, [onClear]);

  return (
    <div className="terminal-wrapper">
      <div ref={containerRef} className="terminal-container" />
    </div>
  );
}

// Helper to get terminal methods from ref
export function getTerminalMethods(element: HTMLDivElement | null): TerminalRef | null {
  if (!element) return null;
  return (element as HTMLDivElement & { terminalMethods?: TerminalRef }).terminalMethods || null;
}
