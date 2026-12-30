import { Component } from 'react';

export default class ErrorBoundary extends Component {
    state = { error: null };

    static getDerivedStateFromError(error) {
        return { error };
    }

    render() {
        if (!this.state.error) return this.props.children;

        return (
            <div className="m-6 rounded-xl border border-danger/30 bg-surface p-6">
                <h2 className="font-semibold text-danger">មានកំហុសក្នុងទំព័រ</h2>
                <p className="mt-2 text-sm text-app-muted">{String(this.state.error?.message)}</p>
                <button onClick={() => window.location.reload()}
                    className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm text-white hover:bg-primary-hover">
                    ផ្ទុកឡើងវិញ
                </button>
            </div>
        );
    }
}