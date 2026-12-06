export function ProgressBar({ value, max, tone = 'primary' }) {
    const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
    return (<div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <div className={tone === 'success' ? 'progress__bar progress__bar--success' : 'progress__bar'} style={{ inlineSize: `${percent}%` }}/>
    </div>);
}
