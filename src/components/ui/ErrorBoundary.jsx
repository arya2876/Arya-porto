import { Component } from 'react';

/**
 * Kalau isinya gagal, mis. gambarnya tidak terunduh, hanya bagian itu yang hilang.
 * Tanpa ini React mengosongkan seluruh halaman.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
