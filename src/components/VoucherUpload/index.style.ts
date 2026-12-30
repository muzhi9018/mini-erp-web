import { createStyles, keyframes } from 'antd-style';

const voucherSlide = keyframes`
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(240%);
  }
`;

export const useVoucherUploadStyles = createStyles(({ css, token }) => ({
  root: css`
    position: relative;
    width: 100%;
    min-width: 0;
  `,
  sectioned: css`
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid color-mix(in srgb, ${token.colorBorderSecondary} 82%, transparent);
  `,
  head: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 4px;
  `,
  compactStatusRow: css`
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    margin-bottom: 8px;
  `,
  titleGroup: css`
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex-wrap: wrap;
  `,
  title: css`
    font-size: 13px;
    line-height: 20px;
    font-weight: 600;
    color: ${token.colorText};
  `,
  requiredMark: css`
    margin-left: 2px;
    color: ${token.colorError};
    font-weight: 600;
  `,
  optionalMark: css`
    font-size: 12px;
    font-weight: 400;
    color: ${token.colorTextSecondary};
  `,
  countPill: css`
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 0 8px;
    border-radius: 999px;
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    font-size: 11px;
    line-height: 16px;
    font-weight: 600;
    letter-spacing: 0.01em;
    font-variant-numeric: tabular-nums;
  `,
  countPillReady: css`
    background: color-mix(in srgb, ${token.colorSuccess} 12%, ${token.colorBgContainer});
    color: ${token.colorSuccess};
  `,
  hint: css`
    margin: 0 0 12px;
    font-size: 12px;
    line-height: 18px;
    color: ${token.colorTextSecondary};
  `,
  // 仅作用于本组件内部的 Upload 实例，不全局污染 .ant-upload
  uploadRoot: css`
    display: block;
    width: 100%;
    min-width: 0;
    .ant-upload-select,
    .ant-upload {
      display: block;
      width: 100%;
      min-width: 0;
    }
  `,
  dropzone: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    width: 100%;
    padding: 22px 20px;
    border: 1.5px dashed color-mix(in srgb, ${token.colorBorder} 92%, ${token.colorTextSecondary} 8%);
    border-radius: 12px;
    background: linear-gradient(
      180deg,
      color-mix(in srgb, ${token.colorFillAlter} 80%, ${token.colorBgContainer}) 0%,
      ${token.colorFillAlter} 100%
    );
    text-align: center;
    cursor: pointer;
    transition:
      border-color 0.16s cubic-bezier(0.2, 0.8, 0.2, 1),
      background-color 0.16s cubic-bezier(0.2, 0.8, 0.2, 1),
      box-shadow 0.16s cubic-bezier(0.2, 0.8, 0.2, 1);
    &:hover:not([data-disabled='true']) {
      border-color: color-mix(in srgb, ${token.colorPrimary} 46%, ${token.colorBorder});
      background: color-mix(in srgb, ${token.colorPrimary} 3%, ${token.colorFillAlter});
    }
    &[data-disabled='true'] {
      cursor: not-allowed;
      opacity: 0.6;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  dragOverTarget: css`
    border-style: solid !important;
    border-color: ${token.colorPrimary} !important;
    background: color-mix(in srgb, ${token.colorPrimary} 7%, ${token.colorBgContainer}) !important;
    box-shadow: 0 0 0 3px color-mix(in srgb, ${token.colorPrimary} 14%, transparent);
  `,
  iconTile: css`
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 11px;
    border: 1px solid color-mix(in srgb, ${token.colorBorder} 90%, transparent);
    background: ${token.colorBgContainer};
    color: ${token.colorPrimary};
    box-shadow:
      0 2px 6px color-mix(in srgb, ${token.colorText} 6%, transparent),
      inset 0 1px 0 color-mix(in srgb, ${token.colorBgContainer} 90%, transparent);
    transition: transform 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  iconTileDragOver: css`
    transform: translateY(-2px) scale(1.04);
    @media (prefers-reduced-motion: reduce) {
      transform: none;
    }
  `,
  dropCopy: css`
    display: grid;
    gap: 3px;
    strong {
      font-size: 13px;
      line-height: 20px;
      font-weight: 500;
      color: ${token.colorText};
    }
    span {
      font-size: 12px;
      line-height: 18px;
      color: ${token.colorTextSecondary};
    }
  `,
  pickBtn: css`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 34px;
    margin-top: 2px;
    padding: 0 14px;
    border: 1px solid color-mix(in srgb, ${token.colorBorder} 88%, ${token.colorText} 12%);
    border-radius: 8px;
    background: ${token.colorBgContainer};
    color: ${token.colorPrimary};
    font-family: inherit;
    font-size: 13px;
    line-height: 20px;
    font-weight: 500;
    cursor: pointer;
    box-shadow:
      0 1px 2px color-mix(in srgb, ${token.colorText} 6%, transparent),
      inset 0 1px 0 color-mix(in srgb, ${token.colorBgContainer} 95%, transparent);
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease,
      box-shadow 0.14s ease,
      transform 80ms ease-out;
    &:hover:not(:disabled) {
      background: color-mix(in srgb, ${token.colorPrimary} 5%, ${token.colorBgContainer});
      border-color: color-mix(in srgb, ${token.colorPrimary} 42%, ${token.colorBorder});
      box-shadow: 0 2px 6px color-mix(in srgb, ${token.colorPrimary} 12%, transparent);
    }
    &:active:not(:disabled) {
      transform: scale(0.975);
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    &:disabled {
      cursor: not-allowed;
      opacity: 0.48;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
      &:active:not(:disabled) {
        transform: none;
      }
    }
  `,
  grid: css`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
    > li {
      min-width: 0;
      margin: 0;
      padding: 0;
    }
    @media (max-width: 600px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
  `,
  card: css`
    display: flex;
    flex-direction: column;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 10px;
    background: ${token.colorBgContainer};
    overflow: hidden;
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
    &:hover {
      border-color: color-mix(in srgb, ${token.colorPrimary} 34%, ${token.colorBorder});
      box-shadow: 0 4px 14px color-mix(in srgb, ${token.colorText} 7%, transparent);
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  cardError: css`
    border-color: color-mix(in srgb, ${token.colorError} 42%, ${token.colorBorder});
  `,
  stage: css`
    position: relative;
    height: 112px;
    background: ${token.colorBgLayout};
    border-bottom: 1px solid color-mix(in srgb, ${token.colorBorderSecondary} 78%, transparent);
    overflow: hidden;
    @media (max-width: 600px) {
      height: 100px;
    }
  `,
  previewBtn: css`
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
    overflow: hidden;
    &:disabled {
      cursor: default;
      opacity: 1;
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: -2px;
    }
    &:hover:not(:disabled) [data-vu-thumb='true'] {
      transform: scale(1.035);
    }
    &:hover:not(:disabled) [data-vu-hover='true'],
    &:focus-visible [data-vu-hover='true'] {
      opacity: 1;
    }
    @media (prefers-reduced-motion: reduce) {
      &:hover:not(:disabled) [data-vu-thumb='true'] {
        transform: none;
      }
    }
  `,
  thumb: css`
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  pdfTile: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    width: 100%;
    height: 100%;
    background: color-mix(in srgb, ${token.colorError} 4%, ${token.colorFillAlter});
    color: ${token.colorError};
    span {
      font-size: 11px;
      line-height: 16px;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
  `,
  imageFallbackTile: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    width: 100%;
    height: 100%;
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    span {
      font-size: 11px;
      line-height: 16px;
      font-weight: 500;
    }
  `,
  hoverPillOverlay: css`
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(16, 24, 39, 0.22);
    opacity: 0;
    transition: opacity 0.15s ease;
    pointer-events: none;
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  hoverChip: css`
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 12px;
    border-radius: 999px;
    background: rgba(16, 24, 39, 0.74);
    backdrop-filter: blur(10px) saturate(160%);
    -webkit-backdrop-filter: blur(10px) saturate(160%);
    color: ${token.colorTextLightSolid};
    font-size: 12px;
    line-height: 18px;
    font-weight: 500;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.24);
    @media (prefers-reduced-transparency: reduce) {
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      background: rgba(16, 24, 39, 0.92);
    }
  `,
  mask: css`
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px;
    font-size: 12px;
    font-weight: 500;
    pointer-events: none;
  `,
  maskUploading: css`
    background: color-mix(in srgb, ${token.colorBgContainer} 78%, transparent);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    color: ${token.colorText};
    @media (prefers-reduced-transparency: reduce) {
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      background: ${token.colorBgContainer};
    }
  `,
  maskError: css`
    background: color-mix(in srgb, ${token.colorErrorBg} 86%, transparent);
    color: ${token.colorError};
  `,
  progressTrack: css`
    display: block;
    width: 72%;
    height: 4px;
    border-radius: 999px;
    background: color-mix(in srgb, ${token.colorPrimary} 18%, ${token.colorBorderSecondary});
    overflow: hidden;
    > i {
      display: block;
      width: 46%;
      height: 100%;
      border-radius: 999px;
      background: ${token.colorPrimary};
      animation: ${voucherSlide} 1s ease-in-out infinite;
    }
    @media (prefers-reduced-motion: reduce) {
      > i {
        animation: none;
        width: 60%;
      }
    }
  `,
  removeBtn: css`
    position: absolute;
    top: 7px;
    right: 7px;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 1px solid color-mix(in srgb, ${token.colorBorder} 80%, transparent);
    border-radius: 50%;
    background: color-mix(in srgb, ${token.colorBgContainer} 90%, transparent);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: ${token.colorTextSecondary};
    cursor: pointer;
    box-shadow: 0 1px 4px color-mix(in srgb, ${token.colorText} 12%, transparent);
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease,
      color 0.14s ease,
      transform 80ms ease-out;
    &::after {
      content: '';
      position: absolute;
      inset: -5px;
    }
    &:hover:not(:disabled) {
      background: ${token.colorError};
      border-color: ${token.colorError};
      color: ${token.colorTextLightSolid};
    }
    &:active:not(:disabled) {
      transform: scale(0.92);
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    &:disabled {
      cursor: not-allowed;
      opacity: 0.48;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
      &:active:not(:disabled) {
        transform: none;
      }
    }
    @media (prefers-reduced-transparency: reduce) {
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      background: ${token.colorBgContainer};
    }
  `,
  meta: css`
    display: grid;
    gap: 3px;
    padding: 8px 10px 9px;
    background: ${token.colorBgContainer};
    min-width: 0;
  `,
  fileName: css`
    font-size: 12px;
    line-height: 17px;
    font-weight: 500;
    color: ${token.colorText};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  `,
  subRow: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    min-width: 0;
    font-size: 11px;
    line-height: 16px;
    color: ${token.colorTextSecondary};
  `,
  status: css`
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    > i {
      flex: none;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: ${token.colorTextSecondary};
    }
  `,
  statusDone: css`
    color: ${token.colorSuccess};
    > i {
      background: ${token.colorSuccess};
    }
  `,
  statusUploading: css`
    color: ${token.colorPrimary};
    > i {
      background: ${token.colorPrimary};
    }
  `,
  statusError: css`
    color: ${token.colorError};
    > i {
      background: ${token.colorError};
    }
  `,
  fileSize: css`
    flex: none;
    font-family: ${token.fontFamilyCode};
    font-size: 11px;
    color: ${token.colorTextSecondary};
    font-variant-numeric: tabular-nums;
    @media (max-width: 600px) {
      display: none;
    }
  `,
  addItem: css`
    display: flex;
  `,
  addTile: css`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    width: 100%;
    min-height: 164px;
    padding: 14px 10px;
    border: 1.5px dashed color-mix(in srgb, ${token.colorBorder} 94%, ${token.colorTextSecondary} 6%);
    border-radius: 10px;
    background: ${token.colorFillAlter};
    color: ${token.colorTextSecondary};
    font-family: inherit;
    text-align: center;
    cursor: pointer;
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease,
      color 0.15s ease,
      transform 80ms ease-out;
    &:hover:not(:disabled) {
      border-color: color-mix(in srgb, ${token.colorPrimary} 48%, ${token.colorBorder});
      background: color-mix(in srgb, ${token.colorPrimary} 4%, ${token.colorFillAlter});
      color: ${token.colorPrimary};
    }
    &:active:not(:disabled) {
      transform: scale(0.98);
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    &:disabled {
      cursor: not-allowed;
      opacity: 0.48;
    }
    strong {
      font-size: 12px;
      line-height: 18px;
      font-weight: 500;
      color: ${token.colorText};
    }
    > span:last-child {
      font-size: 11px;
      line-height: 16px;
      color: ${token.colorTextSecondary};
    }
    @media (max-width: 600px) {
      min-height: 152px;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
      &:active:not(:disabled) {
        transform: none;
      }
    }
  `,
  addIcon: css`
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    margin-bottom: 2px;
    border-radius: 50%;
    border: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorBgContainer};
    color: ${token.colorPrimary};
    box-shadow: 0 1px 3px color-mix(in srgb, ${token.colorText} 6%, transparent);
  `,

  // ── Quick Look 顶层预览灯箱 ──
  lightboxMask: css`
    && {
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      @media (prefers-reduced-transparency: reduce) {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }
    }
  `,
  lightboxContainer: css`
    && {
      padding: 0;
      border: 1px solid color-mix(in srgb, ${token.colorBorderSecondary} 90%, transparent);
      border-radius: 14px;
      background: ${token.colorBgContainer};
      box-shadow: ${token.boxShadowSecondary};
      overflow: hidden;
    }
  `,
  lightboxBody: css`
    && {
      padding: 0;
    }
  `,
  lbShell: css`
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - 38px);
    color: ${token.colorText};
    font-size: 13px;
    line-height: 20px;
  `,
  lbHead: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    border-bottom: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorBgContainer};
    flex: none;
  `,
  lbInfo: css`
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    strong {
      font-size: 14px;
      line-height: 20px;
      font-weight: 600;
      color: ${token.colorText};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
  lbTypeBadge: css`
    flex: none;
    display: inline-flex;
    align-items: center;
    height: 20px;
    padding: 0 7px;
    border-radius: 5px;
    background: color-mix(in srgb, ${token.colorPrimary} 10%, ${token.colorBgContainer});
    color: ${token.colorPrimary};
    font-size: 11px;
    font-weight: 600;
  `,
  lbMeta: css`
    flex: none;
    font-size: 12px;
    color: ${token.colorTextSecondary};
    font-variant-numeric: tabular-nums;
    @media (max-width: 600px) {
      display: none;
    }
  `,
  lbActions: css`
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex: none;
  `,
  lbOpenLink: css`
    display: inline-flex;
    align-items: center;
    height: 30px;
    padding: 0 11px;
    border: 1px solid ${token.colorBorder};
    border-radius: 7px;
    background: ${token.colorBgContainer};
    color: ${token.colorText};
    font-size: 12px;
    font-weight: 500;
    text-decoration: none;
    &:hover {
      background: ${token.colorFillAlter};
      color: ${token.colorPrimary};
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
  `,
  lbCloseBtn: css`
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: ${token.colorTextSecondary};
    cursor: pointer;
    transition:
      background-color 0.14s ease,
      color 0.14s ease;
    &:hover {
      background: ${token.colorFillAlter};
      color: ${token.colorText};
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  lbStage: css`
    position: relative;
    flex: 1 1 auto;
    min-height: 280px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px 56px;
    background: ${token.colorBgLayout};
    overflow: auto;
    @media (max-width: 600px) {
      padding: 14px 12px;
    }
  `,
  lbImg: css`
    display: block;
    max-width: 100%;
    max-height: calc(100dvh - 210px);
    object-fit: contain;
    border-radius: 8px;
    background: ${token.colorBgContainer};
    box-shadow: 0 4px 20px color-mix(in srgb, ${token.colorText} 12%, transparent);
  `,
  lbFrame: css`
    display: block;
    width: 100%;
    height: min(66dvh, 580px);
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 8px;
    background: ${token.colorBgContainer};
  `,
  lbNav: css`
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 2;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 1px solid color-mix(in srgb, ${token.colorBorder} 80%, transparent);
    border-radius: 50%;
    background: color-mix(in srgb, ${token.colorBgContainer} 88%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    color: ${token.colorText};
    cursor: pointer;
    box-shadow: 0 2px 10px color-mix(in srgb, ${token.colorText} 12%, transparent);
    transition:
      background-color 0.14s ease,
      color 0.14s ease,
      transform 80ms ease-out;
    &:hover {
      background: ${token.colorBgContainer};
      color: ${token.colorPrimary};
    }
    &:active {
      transform: translateY(-50%) scale(0.94);
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    @media (max-width: 600px) {
      width: 32px;
      height: 32px;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
      &:active {
        transform: translateY(-50%);
      }
    }
    @media (prefers-reduced-transparency: reduce) {
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      background: ${token.colorBgContainer};
    }
  `,
  lbNavPrev: css`
    left: 12px;
  `,
  lbNavNext: css`
    right: 12px;
  `,
  lbFoot: css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 10px 16px;
    border-top: 1px solid ${token.colorBorderSecondary};
    background: ${token.colorBgContainer};
    flex: none;
  `,
  lbThumbs: css`
    display: flex;
    align-items: center;
    gap: 8px;
    overflow-x: auto;
    max-width: 100%;
    margin: 0;
    padding: 2px;
    list-style: none;
    > li {
      flex: none;
      margin: 0;
      padding: 0;
    }
  `,
  lbThumb: css`
    flex: none;
    width: 44px;
    height: 34px;
    padding: 0;
    border: 1.5px solid ${token.colorBorderSecondary};
    border-radius: 6px;
    background: ${token.colorFillAlter};
    cursor: pointer;
    overflow: hidden;
    opacity: 0.72;
    transition:
      opacity 0.14s ease,
      border-color 0.14s ease,
      transform 80ms ease-out;
    &:hover {
      opacity: 1;
    }
    &:focus-visible {
      outline: 2px solid ${token.colorPrimary};
      outline-offset: 2px;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  `,
  lbThumbActive: css`
    opacity: 1;
    border-color: ${token.colorPrimary};
    box-shadow: 0 0 0 2px color-mix(in srgb, ${token.colorPrimary} 18%, transparent);
  `,
  lbThumbPdf: css`
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    font-size: 10px;
    font-weight: 600;
    color: ${token.colorError};
  `,
  lbTip: css`
    margin-left: auto;
    font-size: 12px;
    color: ${token.colorTextSecondary};
  `,
}));
