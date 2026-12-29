"use client";

import { X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { setPointerOrigin } from "../pointerOrigin";
import styles from "./CloseButton.module.css";

/** 상세 패널의 닫기. 닫힘 전환은 PageMask 가 `data-close` 를 보고 맡는다. */
export default function CloseButton({ label }: { label: string }) {
  return (
    <Link
      href="/#projects"
      className={styles.button}
      aria-label={label}
      data-close
      onPointerEnter={setPointerOrigin}
      onPointerLeave={setPointerOrigin}
    >
      <X size={20} aria-hidden="true" />
    </Link>
  );
}
