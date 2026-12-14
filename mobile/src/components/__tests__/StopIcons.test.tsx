import React from 'react';
import TestRenderer from 'react-test-renderer';
import { Square, Stop, StopCircle } from '../icons';

describe('Stop / Square SFSymbol icons', () => {
  it('renders Square icon without throwing', () => {
    let renderer: any;
    TestRenderer.act(() => {
      renderer = TestRenderer.create(<Square size={16} color="#FF453A" />);
    });
    expect(renderer.toJSON()).not.toBeNull();
  });

  it('renders Stop icon with fill', () => {
    let renderer: any;
    TestRenderer.act(() => {
      renderer = TestRenderer.create(<Stop size={14} color="#FFFFFF" fill="#FFFFFF" />);
    });
    expect(renderer.toJSON()).not.toBeNull();
  });

  it('renders StopCircle icon', () => {
    let renderer: any;
    TestRenderer.act(() => {
      renderer = TestRenderer.create(<StopCircle size={20} color="#FF453A" />);
    });
    expect(renderer.toJSON()).not.toBeNull();
  });
});
