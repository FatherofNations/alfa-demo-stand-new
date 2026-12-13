import { Picture } from "@/components/Picture/Picture";
import { asset } from "@/lib/basePath";
import styles from "./BranchMarks.module.css";

const mask = `url("${asset("/svg/ksb/boss-company-mask.svg")}")`;
const masks = { maskImage: Array(4).fill(mask).join(", ") };

/** Оригинал 68×68 из шапки Альфа-Босса. Скругление каждого знака задаёт векторная маска. */
export function BranchMarks() {
  return <Picture name="ksb-boss/companies" className={styles.marks} style={masks} />;
}
