export function StatusBar({ status, statusType, isRunning }) {
  return (
    <div className="left-panel-footer">
      <div className="status-line">
        <span className="status-prompt">&gt;</span>
        <span className={`status-text ${statusType || ''}`}>
          {status || 'ready'}
        </span>
        {isRunning && <span className="status-cursor" />}
      </div>
    </div>
  );
}
