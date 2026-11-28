import React from 'react';
import { BRAND_TITLE_COLOR_DEFAULTS, BRAND_TITLE_TEXT_DEFAULTS } from '../config/sqaConfig';
import type { BrandTitleRun, ComponentStyleOverrides, Language, ThemeOverrides } from '../types/sqa';

interface BrandTitleProps {
  language: Language;
  componentStyles: ComponentStyleOverrides;
  themeOverrides: ThemeOverrides;
  isDark: boolean;
  className?: string;
}

export const BrandTitle: React.FC<BrandTitleProps> = ({
  language,
  componentStyles,
  themeOverrides,
  isDark,
  className = '',
}) => {
  const runs: BrandTitleRun[] =
    componentStyles.brand_title?.[language] ?? BRAND_TITLE_TEXT_DEFAULTS[language];

  const brandColors = themeOverrides.brand ?? BRAND_TITLE_COLOR_DEFAULTS;
  const primaryColor = isDark ? brandColors.primary_dark : brandColors.primary_light;
  const accentColor = isDark ? brandColors.accent_dark : brandColors.accent_light;

  return (
    <span className={className} lang={language}>
      {runs.map((run, idx) => {
        const defaultColor = run.part === 'accent' ? accentColor : primaryColor;
        const customSizeStyle = run.fontSize
          ? ({ '--brand-run-size': `${run.fontSize}px`, fontSize: `${run.fontSize}px` } as React.CSSProperties)
          : {};
        return (
          <span
            key={`${language}-${idx}-${run.text}`}
            className="sqa-brand-run"
            data-custom-size={run.fontSize ? 'true' : undefined}
            style={{
              color: run.color || defaultColor,
              fontFamily: run.fontFamily || undefined,
              ...customSizeStyle,
              fontWeight: run.fontWeight ?? undefined,
              fontStyle: run.fontStyle ?? undefined,
            }}
          >
            {run.text}
          </span>
        );
      })}
    </span>
  );
};
