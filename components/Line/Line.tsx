import styles from "./Line.module.css";

/** 폭을 채우는 1px 구분선 */
export default function Line({ className }: { className?: string }) {
  return (
    <div
      className={className ? `${styles.line} ${className}` : styles.line}
      aria-hidden="true"
    />
  );
}
