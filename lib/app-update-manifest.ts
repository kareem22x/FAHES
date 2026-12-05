/**
 * The manifest the app's update client reads at launch.
 *
 * ⚠️ **Generated file** — `scripts/publish-app-update.mjs` overwrites it on
 * every publish. Do not hand-edit: the hashes must match the bytes that were
 * uploaded, and a wrong hash makes `expo-updates` discard the download and keep
 * the embedded bundle (silently — the app simply never updates).
 *
 * Published: 2026-12-05T10:57:24.289Z · runtime 1.0.4 · app 1.0.4
 */

export type AppUpdateAsset = {
  /** Base64 SHA-256 of the file. Doubles as the on-disk name and cache key. */
  hash: string
  key: string
  url: string
  contentType: string
}

export type AppUpdateManifest = {
  id: string
  createdAt: string
  /** Must equal the binary's `runtimeVersion`, or the client refuses it. */
  runtimeVersion: string
  launchAsset: AppUpdateAsset
  assets: AppUpdateAsset[]
  metadata: Record<string, unknown>
}

export const APP_UPDATE_MANIFEST: AppUpdateManifest | null = {
  "id": "e8b73964-8dc6-41df-b48c-f5b1e30e4d3e",
  "createdAt": "2026-12-05T10:57:24.289Z",
  "runtimeVersion": "1.0.4",
  "launchAsset": {
    "hash": "adipB7z/+BEFGPVGVwbp0LZP935Lk9Yvy5YLkPLA1kY=",
    "key": "adipB7z/+BEFGPVGVwbp0LZP935Lk9Yvy5YLkPLA1kY=",
    "url": "https://fahes-gray.vercel.app/updates/1.0.4/bundle-adipB7zBEFGPVGVw.hbc",
    "contentType": "application/javascript"
  },
  "assets": [
    {
      "hash": "5NeR/A3B4otUZS+vE6KmqQ2Q9IY39Tn3qCSWBXMstOU=",
      "key": "5NeR/A3B4otUZS+vE6KmqQ2Q9IY39Tn3qCSWBXMstOU=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/5NeRA3B4otUZSvE6KmqQ2Q9IY39Tn3qC.ttf",
      "contentType": "font/ttf"
    },
    {
      "hash": "mtuMXvypMuK3MrKT2oE70uMZUiYwVrzp4lF/7A8LanY=",
      "key": "mtuMXvypMuK3MrKT2oE70uMZUiYwVrzp4lF/7A8LanY=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/mtuMXvypMuK3MrKT2oE70uMZUiYwVrzp.png",
      "contentType": "image/png"
    },
    {
      "hash": "i2Gkx+9w3JJ1PwSUl2SC9m/UFQ7CPfx3KrZeEDc6+lU=",
      "key": "i2Gkx+9w3JJ1PwSUl2SC9m/UFQ7CPfx3KrZeEDc6+lU=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/i2Gkx9w3JJ1PwSUl2SC9mUFQ7CPfx3Kr.png",
      "contentType": "image/png"
    },
    {
      "hash": "kGZm3WiTRq2iMs42ia3vkHtCV/obWT8DY40rlJf2SIQ=",
      "key": "kGZm3WiTRq2iMs42ia3vkHtCV/obWT8DY40rlJf2SIQ=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/kGZm3WiTRq2iMs42ia3vkHtCVobWT8DY.png",
      "contentType": "image/png"
    },
    {
      "hash": "/6fuRbdkBbpzkhSVAI99aMneY5X0tpQdsGNGX244IyA=",
      "key": "/6fuRbdkBbpzkhSVAI99aMneY5X0tpQdsGNGX244IyA=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/6fuRbdkBbpzkhSVAI99aMneY5X0tpQds.png",
      "contentType": "image/png"
    },
    {
      "hash": "hM9es7ICUPaeDkczvrTaX0F/BoKJKlrRteYlcHU8IbE=",
      "key": "hM9es7ICUPaeDkczvrTaX0F/BoKJKlrRteYlcHU8IbE=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/hM9es7ICUPaeDkczvrTaX0FBoKJKlrRt.png",
      "contentType": "image/png"
    },
    {
      "hash": "yGu0he7mh+BsUA/EI09RpnhLRTDCrhHQx2SBEQvOMQU=",
      "key": "yGu0he7mh+BsUA/EI09RpnhLRTDCrhHQx2SBEQvOMQU=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/yGu0he7mhBsUAEI09RpnhLRTDCrhHQx2.png",
      "contentType": "image/png"
    },
    {
      "hash": "0Dpc16Zu8QxRR5FvnVh4stCgpa1G9AWjHNmWfvqlWv0=",
      "key": "0Dpc16Zu8QxRR5FvnVh4stCgpa1G9AWjHNmWfvqlWv0=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/0Dpc16Zu8QxRR5FvnVh4stCgpa1G9AWj.png",
      "contentType": "image/png"
    },
    {
      "hash": "q1YT0s5w+mfFkm6DE1NmSUUZn8GV+m/nbF/jzsRS4xo=",
      "key": "q1YT0s5w+mfFkm6DE1NmSUUZn8GV+m/nbF/jzsRS4xo=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/q1YT0s5wmfFkm6DE1NmSUUZn8GVmnbFj.png",
      "contentType": "image/png"
    },
    {
      "hash": "xOVOagp95jaqFTN4+8YupKQWlb/t+Af5Dfexj/1zP2c=",
      "key": "xOVOagp95jaqFTN4+8YupKQWlb/t+Af5Dfexj/1zP2c=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/xOVOagp95jaqFTN48YupKQWlbtAf5Dfe.png",
      "contentType": "image/png"
    },
    {
      "hash": "IyXFOnPlTEOMu8YN/92LUT1HG6QuL1ZxPvQEuV4Mofw=",
      "key": "IyXFOnPlTEOMu8YN/92LUT1HG6QuL1ZxPvQEuV4Mofw=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/IyXFOnPlTEOMu8YN92LUT1HG6QuL1ZxP.png",
      "contentType": "image/png"
    },
    {
      "hash": "sbwYEMoj4sOM12lxxDWR1yYWEGEkDYt5KwV1cZbdtSg=",
      "key": "sbwYEMoj4sOM12lxxDWR1yYWEGEkDYt5KwV1cZbdtSg=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/sbwYEMoj4sOM12lxxDWR1yYWEGEkDYt5.png",
      "contentType": "image/png"
    },
    {
      "hash": "y9+SE+VfZcSNB2rNhCO3ya7k8bgRAf9slaOMTNioZGE=",
      "key": "y9+SE+VfZcSNB2rNhCO3ya7k8bgRAf9slaOMTNioZGE=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/y9SEVfZcSNB2rNhCO3ya7k8bgRAf9sla.png",
      "contentType": "image/png"
    },
    {
      "hash": "0FydMNefRaeOVYWi5+xnxqBqiD3ZE34dUFnoyHszznY=",
      "key": "0FydMNefRaeOVYWi5+xnxqBqiD3ZE34dUFnoyHszznY=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/0FydMNefRaeOVYWi5xnxqBqiD3ZE34dU.png",
      "contentType": "image/png"
    },
    {
      "hash": "unIvskv/CkxS5lbN8gXerFxd+F5briv20wcTvVDG1fc=",
      "key": "unIvskv/CkxS5lbN8gXerFxd+F5briv20wcTvVDG1fc=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/unIvskvCkxS5lbN8gXerFxdF5briv20w.png",
      "contentType": "image/png"
    },
    {
      "hash": "UwD1C+NlnRfYzuho7E5sDT9OiZRP1YmdPCD2p2egRfU=",
      "key": "UwD1C+NlnRfYzuho7E5sDT9OiZRP1YmdPCD2p2egRfU=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/UwD1CNlnRfYzuho7E5sDT9OiZRP1YmdP.png",
      "contentType": "image/png"
    },
    {
      "hash": "bI8Rv9HH4idp3BNcFuzQ4FO7VVVNqIuWEdnPcdEhNvE=",
      "key": "bI8Rv9HH4idp3BNcFuzQ4FO7VVVNqIuWEdnPcdEhNvE=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/bI8Rv9HH4idp3BNcFuzQ4FO7VVVNqIuW.png",
      "contentType": "image/png"
    },
    {
      "hash": "XQdeDCh8T0RBtbXI/H6lzSfBG7YX7OoJdVlVvLGIkIM=",
      "key": "XQdeDCh8T0RBtbXI/H6lzSfBG7YX7OoJdVlVvLGIkIM=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/XQdeDCh8T0RBtbXIH6lzSfBG7YX7OoJd.png",
      "contentType": "image/png"
    },
    {
      "hash": "wV7HKnTROVchGAgxPVw13rf3YGxtItvdzrAADU4FR60=",
      "key": "wV7HKnTROVchGAgxPVw13rf3YGxtItvdzrAADU4FR60=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/wV7HKnTROVchGAgxPVw13rf3YGxtItvd.png",
      "contentType": "image/png"
    },
    {
      "hash": "ppou21tsYLhDPVttI8afUgzNimAvP2DnmW5Ilxi8F1w=",
      "key": "ppou21tsYLhDPVttI8afUgzNimAvP2DnmW5Ilxi8F1w=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/ppou21tsYLhDPVttI8afUgzNimAvP2Dn.png",
      "contentType": "image/png"
    },
    {
      "hash": "J/TSKdRAklv3IS1d//pF1Zayx7O7KQXJa4ObIIGh2+s=",
      "key": "J/TSKdRAklv3IS1d//pF1Zayx7O7KQXJa4ObIIGh2+s=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/JTSKdRAklv3IS1dpF1Zayx7O7KQXJa4O.png",
      "contentType": "image/png"
    },
    {
      "hash": "cIp5z1YbiipIUM4CVFhNOlIxBGvgj7f630tu39sxF4s=",
      "key": "cIp5z1YbiipIUM4CVFhNOlIxBGvgj7f630tu39sxF4s=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/cIp5z1YbiipIUM4CVFhNOlIxBGvgj7f6.png",
      "contentType": "image/png"
    },
    {
      "hash": "rPaRlXo7zOfRlYVtzpilzxTc4QvqKKpcELNVDAeOI7U=",
      "key": "rPaRlXo7zOfRlYVtzpilzxTc4QvqKKpcELNVDAeOI7U=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/rPaRlXo7zOfRlYVtzpilzxTc4QvqKKpc.png",
      "contentType": "image/png"
    },
    {
      "hash": "beyjK1a5f6H6h/rNaZa0bMRRkKVTQA5/698dIJMJm1c=",
      "key": "beyjK1a5f6H6h/rNaZa0bMRRkKVTQA5/698dIJMJm1c=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/beyjK1a5f6H6hrNaZa0bMRRkKVTQA569.png",
      "contentType": "image/png"
    },
    {
      "hash": "78edo8TJffsVcb/2IClYqwUpxaox6DkmAFeLPjWdFEc=",
      "key": "78edo8TJffsVcb/2IClYqwUpxaox6DkmAFeLPjWdFEc=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/78edo8TJffsVcb2IClYqwUpxaox6DkmA.png",
      "contentType": "image/png"
    },
    {
      "hash": "5T8eafhi5ZX10RnAQoY/8qRE/kKZbSK7q4drMAc9D7o=",
      "key": "5T8eafhi5ZX10RnAQoY/8qRE/kKZbSK7q4drMAc9D7o=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/5T8eafhi5ZX10RnAQoY8qREkKZbSK7q4.xml",
      "contentType": "application/octet-stream"
    },
    {
      "hash": "/aPxg66F5jvLznCnQnbqIgMyroQfdGw3CwsqtANVo1c=",
      "key": "/aPxg66F5jvLznCnQnbqIgMyroQfdGw3CwsqtANVo1c=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/aPxg66F5jvLznCnQnbqIgMyroQfdGw3C.xml",
      "contentType": "application/octet-stream"
    },
    {
      "hash": "HGayFlZtpSgXq9H/dQDCgXSGZF0ImlTAOJdRzU0Maxc=",
      "key": "HGayFlZtpSgXq9H/dQDCgXSGZF0ImlTAOJdRzU0Maxc=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/HGayFlZtpSgXq9HdQDCgXSGZF0ImlTAO.ttf",
      "contentType": "font/ttf"
    },
    {
      "hash": "Lclv0va5hR1+FjVnJ6sdMAtby2pJ/HPjjWRHBoVC8yk=",
      "key": "Lclv0va5hR1+FjVnJ6sdMAtby2pJ/HPjjWRHBoVC8yk=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/Lclv0va5hR1FjVnJ6sdMAtby2pJHPjjW.ttf",
      "contentType": "font/ttf"
    },
    {
      "hash": "4jXS0fuf3DcfH0RMeFgktlbou+JJPQqGREtljh7fSGE=",
      "key": "4jXS0fuf3DcfH0RMeFgktlbou+JJPQqGREtljh7fSGE=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/4jXS0fuf3DcfH0RMeFgktlbouJJPQqGR.ttf",
      "contentType": "font/ttf"
    },
    {
      "hash": "fHnO115sa8laO9qF+GeBPRIvOa+2HGVmw8ahjB5ot8M=",
      "key": "fHnO115sa8laO9qF+GeBPRIvOa+2HGVmw8ahjB5ot8M=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/fHnO115sa8laO9qFGeBPRIvOa2HGVmw8.ttf",
      "contentType": "font/ttf"
    },
    {
      "hash": "Tm+n9VpzbyA9ngsmBej6/+X2SZR0VynKn+wAHy3dKL8=",
      "key": "Tm+n9VpzbyA9ngsmBej6/+X2SZR0VynKn+wAHy3dKL8=",
      "url": "https://fahes-gray.vercel.app/updates/1.0.4/assets/Tmn9VpzbyA9ngsmBej6X2SZR0VynKnwA.ttf",
      "contentType": "font/ttf"
    }
  ],
  "metadata": {
    "appVersion": "1.0.4",
    "publishedBy": "scripts/publish-app-update.mjs"
  }
}
