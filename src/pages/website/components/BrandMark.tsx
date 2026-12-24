import { Link } from '@umijs/max';
import React from 'react';
import { useI18n } from '@/hooks/useI18n';

interface BrandMarkProps {
  compact?: boolean;
  imageSrc?: string;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

const BrandMark: React.FC<BrandMarkProps> = ({
  compact = false,
  imageSrc,
  onClick,
}) => {
  const t = useI18n();

  return (
    <Link
      aria-label={t('website.brand.homeAriaLabel')}
      className="zhulv-brand"
      onClick={onClick}
      to="/"
    >
      {imageSrc ? (
        <img alt="" className="zhulv-brand__image" src={imageSrc} />
      ) : (
        <span className="zhulv-brand__emblem" aria-hidden="true">
          <span />
        </span>
      )}
      {!compact && (
        <span className="zhulv-brand__words">
          <strong>{t('website.brand.name')}</strong>
          <small>ZhuLv Decoration Materials</small>
        </span>
      )}
    </Link>
  );
};

export default BrandMark;
