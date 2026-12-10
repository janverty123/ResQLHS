// Let the map screen select and label the evacuation view when 3D fails.
import React from 'react';
import Campus3D from './Campus3D';

class Boundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    if (this.props.onFail) this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default class CampusMap3D extends React.Component {
  state = { failed: false };
  fail = () => {
    if (this.state.failed) return;
    this.setState({ failed: true });
    if (this.props.onUnavailable) this.props.onUnavailable();
  };
  render() {
    const { onUnavailable, ...rest } = this.props;
    if (this.state.failed) return null;
    return (
      <Boundary onFail={this.fail}>
        <Campus3D {...rest} onError={this.fail} />
      </Boundary>
    );
  }
}
