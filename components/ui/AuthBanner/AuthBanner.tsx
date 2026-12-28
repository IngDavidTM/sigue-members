import React from 'react';
import Image from 'next/image';
import styles from './AuthBanner.module.css';

interface AuthBannerProps {
    iconUrl?: string;
    iconNode?: React.ReactNode;
    title: string;
    subtitle?: string;
    iconShape?: 'square' | 'circle';
}

export function AuthBanner({ iconUrl, iconNode, title, subtitle, iconShape = 'square' }: AuthBannerProps) {
    return (
        <div className={styles.bannerContainer}>
            <div className={styles.stripeTop} />
            <div className={styles.stripeWhite}>
                <div className={styles.contentWrapper}>
                    <div className={styles.iconBox}>
                        {iconUrl ? (
                            <Image src={iconUrl} alt="" width={90} height={90} unoptimized className={styles.imageIcon} aria-hidden="true" />
                        ) : (
                            <div className={`${styles.iconInner} ${iconShape === 'circle' ? styles.iconInnerCircle : ''}`}>
                                {iconNode}
                            </div>
                        )}
                    </div>
                    <div className={styles.textContainer}>
                        <h1 className={styles.title}>{title}</h1>
                        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
                    </div>
                </div>
            </div>
            <div className={styles.stripeBottom} />
        </div>
    );
}
