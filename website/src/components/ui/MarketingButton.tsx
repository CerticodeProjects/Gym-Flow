import React from 'react';
import SpecularButton, { type SpecularButtonProps } from '../admin/SpecularButton';

/**
 * Shared frosted obsidian glass button with real-time WebGL2 specular rim light,
 * matching the signature Admin CTA style across the public GymFlow website.
 */
export const MarketingButton: React.FC<SpecularButtonProps> = ({
  size = 'sm',
  radius = 14,
  tint = '#ffffff',
  tintOpacity = 0.1,
  blur = 12,
  textColor = '#f5f5f5',
  lineColor = '#ffffff',
  baseColor = '#71717a',
  intensity = 1.15,
  className = '',
  children,
  ...rest
}) => {
  const classes = `cursor-target${className ? ` ${className}` : ''}`;

  return (
    <SpecularButton
      size={size}
      radius={radius}
      tint={tint}
      tintOpacity={tintOpacity}
      blur={blur}
      textColor={textColor}
      lineColor={lineColor}
      baseColor={baseColor}
      intensity={intensity}
      className={classes}
      {...rest}
    >
      {children}
    </SpecularButton>
  );
};

export default MarketingButton;
