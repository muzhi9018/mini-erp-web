import { CloseOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Modal } from 'antd';
import { useEffect } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useVoucherUploadStyles } from './index.style';

export type QuickLookItem = {
  uid: string;
  name: string;
  src: string;
  isPdf: boolean;
  sizeText: string;
};

type QuickLookModalProps = {
  items: QuickLookItem[];
  activeUid: string | null;
  onSelect: (uid: string) => void;
  onClose: () => void;
};

export default function QuickLookModal({
  items,
  activeUid,
  onSelect,
  onClose,
}: QuickLookModalProps) {
  const t = useI18n();
  const { styles, cx } = useVoucherUploadStyles();

  const currentIndex =
    activeUid != null ? items.findIndex((item) => item.uid === activeUid) : -1;
  const activeItem = currentIndex >= 0 ? items[currentIndex] : null;
  const hasMultiple = items.length > 1;

  const step = (delta: number) => {
    if (!hasMultiple || currentIndex < 0) return;
    const next = items[(currentIndex + delta + items.length) % items.length];
    if (next) onSelect(next.uid);
  };

  useEffect(() => {
    if (!activeItem) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) {
        // 在捕获阶段拦截 Esc，仅关闭预览灯箱，防止冒泡误关底层业务表单弹窗。
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onClose();
        return;
      }
      if (!hasMultiple) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev = items[(currentIndex - 1 + items.length) % items.length];
        if (prev) onSelect(prev.uid);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = items[(currentIndex + 1) % items.length];
        if (next) onSelect(next.uid);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeItem, currentIndex, hasMultiple, items, onClose, onSelect]);

  const metaBits = activeItem
    ? [
        activeItem.sizeText,
        hasMultiple ? `${currentIndex + 1} / ${items.length}` : '',
      ].filter(Boolean)
    : [];

  return (
    <Modal
      open={Boolean(activeItem)}
      centered
      destroyOnHidden
      closable={false}
      footer={null}
      keyboard={false}
      mask={{ enabled: true, blur: true, closable: true }}
      focusable={{ trap: true, focusTriggerAfterClose: true }}
      width="min(880px, calc(100vw - 32px))"
      onCancel={onClose}
      classNames={{
        mask: styles.lightboxMask,
        container: styles.lightboxContainer,
        body: styles.lightboxBody,
      }}
    >
      {activeItem && (
        <div
          className={styles.lbShell}
          onClick={(event) => event.stopPropagation()}
        >
          <header className={styles.lbHead}>
            <div className={styles.lbInfo}>
              <span className={styles.lbTypeBadge}>
                {activeItem.isPdf
                  ? t('component.voucherUpload.typePdf', 'PDF')
                  : t('component.voucherUpload.typeImage', '图片')}
              </span>
              <strong title={activeItem.name}>{activeItem.name}</strong>
              {metaBits.length > 0 && (
                <span className={styles.lbMeta}>{metaBits.join(' · ')}</span>
              )}
            </div>
            <div className={styles.lbActions}>
              <a
                className={styles.lbOpenLink}
                href={activeItem.src}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('component.voucherUpload.openInNewTab', '新窗口打开')}
              </a>
              <button
                type="button"
                className={styles.lbCloseBtn}
                aria-label={t(
                  'component.voucherUpload.closePreview',
                  '关闭预览',
                )}
                title={`${t('component.voucherUpload.closePreview', '关闭预览')} (Esc)`}
                onClick={onClose}
              >
                <CloseOutlined aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className={styles.lbStage}>
            {hasMultiple && (
              <>
                <button
                  type="button"
                  className={cx(styles.lbNav, styles.lbNavPrev)}
                  aria-label={t(
                    'component.voucherUpload.prevVoucher',
                    '上一份凭证',
                  )}
                  onClick={() => step(-1)}
                >
                  <LeftOutlined aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={cx(styles.lbNav, styles.lbNavNext)}
                  aria-label={t(
                    'component.voucherUpload.nextVoucher',
                    '下一份凭证',
                  )}
                  onClick={() => step(1)}
                >
                  <RightOutlined aria-hidden="true" />
                </button>
              </>
            )}
            {activeItem.isPdf ? (
              <iframe
                className={styles.lbFrame}
                title={activeItem.name}
                src={activeItem.src}
              />
            ) : (
              <img
                className={styles.lbImg}
                src={activeItem.src}
                alt={activeItem.name}
              />
            )}
          </div>

          <footer className={styles.lbFoot}>
            {hasMultiple && (
              <ul className={styles.lbThumbs}>
                {items.map((item) => {
                  const active = item.uid === activeItem.uid;
                  return (
                    <li key={item.uid}>
                      <button
                        type="button"
                        className={cx(
                          styles.lbThumb,
                          active && styles.lbThumbActive,
                        )}
                        aria-label={t(
                          'component.voucherUpload.viewVoucherAria',
                          '查看 {name}',
                          { name: item.name },
                        )}
                        aria-current={active ? 'true' : 'false'}
                        onClick={() => onSelect(item.uid)}
                      >
                        {item.isPdf ? (
                          <span className={styles.lbThumbPdf}>PDF</span>
                        ) : (
                          <img src={item.src} alt="" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <span className={styles.lbTip}>
              {hasMultiple
                ? t(
                    'component.voucherUpload.lightboxTipMulti',
                    '方向键 ← → 切换凭证 · 按 Esc 或点击空白处关闭',
                  )
                : t(
                    'component.voucherUpload.lightboxTipSingle',
                    '按 Esc 或点击空白处关闭',
                  )}
            </span>
          </footer>
        </div>
      )}
    </Modal>
  );
}
