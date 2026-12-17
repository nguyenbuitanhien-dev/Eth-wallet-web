import alertCircleSvg from "../assets/icons/alert-circle.svg";
import arrowLeftSvg from "../assets/icons/arrow-left.svg";
import arrowUpRightSvg from "../assets/icons/arrow-up-right.svg";
import backDocumentSvg from "../assets/icons/back-document.svg";
import checkmarkSvg from "../assets/icons/checkmark.svg";
import chevronDownSvg from "../assets/icons/chevron-down.svg";
import downloadArrowSvg from "../assets/icons/download-arrow.svg";
import externalLinkSvg from "../assets/icons/external-link.svg";
import frontDocumentSvg from "../assets/icons/front-document.svg";
import loadingArcSvg from "../assets/icons/loading-arc.svg";
import openEyeSvg from "../assets/icons/open-eye.svg";
import plusSvg from "../assets/icons/plus.svg";
import refreshSvg from "../assets/icons/refresh.svg";
import shieldCheckSvg from "../assets/icons/shield-check.svg";
import traySvg from "../assets/icons/tray.svg";
import walletSvg from "../assets/icons/wallet.svg";

interface IconProps {
  className?: string;
}

export function IconWallet({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[20.83%_12.5%_16.67%_12.5%]">
        <span className="absolute inset-[-6.67%_-5.56%]">
          <img alt="" className="block max-w-none size-full" src={walletSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconPlus({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[20.83%]">
        <span className="absolute inset-[-7.14%]">
          <img alt="" className="block max-w-none size-full" src={plusSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconSend({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[29.17%]">
        <span className="absolute inset-[-10%]">
          <img alt="" className="block max-w-none size-full" src={arrowUpRightSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconEye({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[20.83%_8.33%]">
        <span className="absolute inset-[-7.14%_-5%]">
          <img alt="" className="block max-w-none size-full" src={openEyeSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconBack({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[20.83%]">
        <span className="absolute inset-[-7.14%]">
          <img alt="" className="block max-w-none size-full" src={arrowLeftSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconCopy({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[12.5%_33.33%_33.33%_12.5%]">
        <span className="absolute inset-[-7.69%]">
          <img alt="" className="block max-w-none size-full" src={backDocumentSvg} />
        </span>
      </span>
      <span className="absolute inset-[33.33%_12.5%_12.5%_33.33%]">
        <span className="absolute inset-[-7.69%]">
          <img alt="" className="block max-w-none size-full" src={frontDocumentSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconDownload({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[12.5%_29.17%_37.5%_29.17%]">
        <span className="absolute inset-[-8.33%_-10%]">
          <img alt="" className="block max-w-none size-full" src={downloadArrowSvg} />
        </span>
      </span>
      <span className="absolute inset-[62.5%_12.5%_12.5%_12.5%]">
        <span className="absolute inset-[-16.67%_-5.56%]">
          <img alt="" className="block max-w-none size-full" src={traySvg} />
        </span>
      </span>
    </span>
  );
}

export function IconCheck({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute bottom-[29.17%] left-[16.67%] right-[16.67%] top-1/4">
        <span className="absolute inset-[-9.09%_-6.25%]">
          <img alt="" className="block max-w-none size-full" src={checkmarkSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconLoader({ className = "size-6" }: IconProps) {
  return (
    <span
      className={`relative inline-block shrink-0 overflow-clip animate-spin ${className}`}
      aria-hidden="true"
    >
      <span className="absolute inset-[12.5%]">
        <span className="absolute inset-[-5.56%]">
          <img alt="" className="block max-w-none size-full" src={loadingArcSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconRefresh({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[15.76%_16.67%_17.57%_17.51%]">
        <span className="absolute inset-[-6.25%_-6.33%]">
          <img alt="" className="block max-w-none size-full" src={refreshSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconShield({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[8.33%_16.67%]">
        <span className="absolute inset-[-5%_-6.25%]">
          <img alt="" className="block max-w-none size-full" src={shieldCheckSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconExternal({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[12.5%]">
        <span className="absolute inset-[-5.56%]">
          <img alt="" className="block max-w-none size-full" src={externalLinkSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconChevron({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute bottom-[37.5%] left-1/4 right-1/4 top-[37.5%]">
        <span className="absolute inset-[-16.67%_-8.33%]">
          <img alt="" className="block max-w-none size-full" src={chevronDownSvg} />
        </span>
      </span>
    </span>
  );
}

export function IconAlert({ className = "size-6" }: IconProps) {
  return (
    <span className={`relative inline-block shrink-0 overflow-clip ${className}`} aria-hidden="true">
      <span className="absolute inset-[8.33%]">
        <span className="absolute inset-[-5%]">
          <img alt="" className="block max-w-none size-full" src={alertCircleSvg} />
        </span>
      </span>
    </span>
  );
}
