import { Component } from 'react';
/** Last-resort boundary so a rendering bug shows a message instead of a blank page. */
export class ErrorBoundary extends Component {
    state = { error: null };
    static getDerivedStateFromError(error) {
        return { error };
    }
    componentDidCatch(error, info) {
        console.error('Unhandled UI error', error, info.componentStack);
    }
    render() {
        if (this.state.error) {
            return (<div className="full-page-center">
          <div className="card" style={{ padding: 24, maxWidth: 480 }}>
            <h2>Something went wrong</h2>
            <p className="muted">{this.state.error.message}</p>
            <button className="btn btn--primary" type="button" onClick={() => window.location.assign('/')}>
              Back to dashboard
            </button>
          </div>
        </div>);
        }
        return this.props.children;
    }
}
