// Blur placeholders (16px WebP, base64) for local villa images.
// Regenerate with: node scripts/process-photos.mjs
const BLURS: Record<string, string> = {
  'hero': 'data:image/webp;base64,UklGRloAAABXRUJQVlA4IE4AAADwAQCdASoQAAsAA4BaJaAC7ACp97Th+AAA/Xg3QfkKEmAU7StYczpTiIEncWDxQvFRiMyDg/DDeildHzYahGHzPk2IRpBwRzNoblPgAAA=',
  'facade': 'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAADQAQCdASoQAAsAA4BaJQBOgBnVURXZAAD+6n5u+f7JY6niscNe1a75u8mPu1FomtpGfVPx6e687t74585kyrrzMIAlgMPTGacEFEULPibHJuPm9XJsQw+9m6lqc4x4AAA=',
  'pool-aerial': 'data:image/webp;base64,UklGRqoAAABXRUJQVlA4IJ4AAAAQBACdASoQABgAPu1iqU2ppaOiMAgBMB2JQBOgAuKysn9R+dXIUMVMgAD+gXrWraP5bLLiMozlKAOzgno+dJsxuduBIKwm9jGi/PHnfKjBcCCswUdECyIxogXeT4LWXRMS7wmFn62btZO+aX95ikLWuavQHz+jQTtekdrgE4SUSuua3+FX/q5JbnafxSZeWUvBdli65vHQ/s8f0gAAAA==',
  'living': 'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAADQAQCdASoQAAsAA4BaJQBOgBX2FdCX+AD+Ve4hJoevu15OwyTMO0FRm6RcyfUY0ACtjGgkfe5C02dXISVYpOVo1dEFUrPSMvuXg5n/TEgllukROb5aYUprQfp7ex90df8CWAAA',
  'kitchen': 'data:image/webp;base64,UklGRmQAAABXRUJQVlA4IFgAAAAQAgCdASoQAAsAA4BaJQBOgB8xkHXpEx9UAP6QwX7BLalCLHiTpj8B/1dOTvFO0h68HBGTxfrttG5zE4C/u4acfPcRu0/yWojpI21fCNbIotSROLkNbRgA',
  'dining': 'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAAAwAgCdASoQAAsAA4BaJZgCdAEQ48PM0RcNAAD+8VAwjv4ezPFy/Q6rKxZB8Phohz2DZoARgc7nUN/RUWuiU16MeuG8CICmDl+VJoBRc9M0ae0BpkiphyKJ36VWSR7b4AA=',
  'stairs': 'data:image/webp;base64,UklGRmoAAABXRUJQVlA4IF4AAAAwAgCdASoQAAsAA4BaJagCdAEenIDHXPQekAD+9Hj/b6zH37ye+wuprxnKRZHA0iAkHTJzDUWLoudxfNm9gwGtGM8xFoymFT8ycs52XKBT9mOyo1svsLejRDfqBAAA',
  'bedroom-mezzanine': 'data:image/webp;base64,UklGRmYAAABXRUJQVlA4IFoAAADQAQCdASoQAAsAA4BaJQBOgCGsZC3ZAAD4MzWyJ/e153OTHpSuGD8H3m5AoIAtD4uum7qI9Sn2u3BKJutvrl8EU0aJpY8we+RI9U9sXbkGrFZn9ouWtEtVAAA=',
  'bedroom': 'data:image/webp;base64,UklGRpQAAABXRUJQVlA4IIgAAADQAwCdASoQABgAPu1mqk2ppaQiMAgBMB2JQBOmUABqj1GmnEfiDtQA/hSJpKt4qSQzoYOQZP6Wq8VXLGo29ETVdRgVWQO2KVWczJ74jOHrh75gHD+FtTYuy5vffF8eodu0NwmbLQq2++W1HOFzc+I7PR5i3i1Yavdt4pva7lQ3VKpdCDnYwAAA',
  'bathroom': 'data:image/webp;base64,UklGRlYAAABXRUJQVlA4IEoAAADQAQCdASoQAAsAA4BaJZACdADDljIssADhLwY/tq490QKZ48XxcmmN7dUmiJhKmtrM61Q7jmvLJzf58lUguqVMrPF16tLcr9FgAA==',
  'terrace': 'data:image/webp;base64,UklGRlAAAABXRUJQVlA4IEQAAADQAQCdASoQAAsAA4BaJZQAAxXs9pihYgD+8zZ269CtLvJlfVo9T1OUGy9GmiVm/pwXMYBf10jhGtt+vzmta1r7XZAAAA==',
  'night-bath': 'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAADwAQCdASoQAAsAA4BaJagCdAEPAaAtn6AA/uxL2G2HfQbH6WdV8TO51m6B0hrp8WYcjd//DVavRvKIZDYRpEzk0qV9h00hPYUlB0GmtFRMoAAA',
  'living-alt': 'data:image/webp;base64,UklGRqoAAABXRUJQVlA4IJ4AAADwAwCdASoQABgAPu1iqU2ppaOiMAgBMB2JYwCw+BAADisCKqSamdogAP59/MHNHKUTAxRoQNfJ0lEI4gDI9oknrxTsRfn8IO+JAdysc0zMSWgk07Gzf/YzrMJrExzGmnd3RuE4qjnbetHLfBIpOicmPe6Zp6csXZTAIe1dtU4x0s//RUk9nWGyXlwJjNUzzbnXgQqdB0DjhfpQPvEAAA==',
  'vanity': 'data:image/webp;base64,UklGRpYAAABXRUJQVlA4IIoAAABQBACdASoQABgAPu1iqU2ppaOiMAgBMB2JQBOmUGQQCEURV/3upnrirCDwAP7MGop1HGjPCkML6K2ISacL9A37jnixlUX/Lw0gvTKDSjpvL+luiPwW8TwIUF4vOUY8lvph0/FtNkNS801q0/i7yd3PspNsJ332/wGfjcmojTEJ5vKFINdKRB+W4AA=',
  'night-arches': 'data:image/webp;base64,UklGRk4AAABXRUJQVlA4IEIAAADwAQCdASoQAAsAA4BaJagCdAEPADyADegA/vhNJFQ+Djtr9uIy2FyJAzIhR16svS/5Wh0bm4IQd7CSmHKupbXgAAA=',
  'night-pool': 'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAADwAQCdASoQAAsAA4BaJbACdADwh2F251gA/u9ozWj+3L0N2DwybdXAKZLmnneWh+LajXNPInvvOrwpI94cp8ddmIXcgX/VR2X69bWGYm0rQAAA',
  'bamboo-night': 'data:image/webp;base64,UklGRkIAAABXRUJQVlA4IDYAAACwAQCdASoQAAsAA4BaJQBOgCHh2bUwAP71mCimCzDiFrSS+7zJmcP/GFmryJ5vYJiUKz40AAA=',
  'detail': 'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAADwAQCdASoQAAsAA4BaJYgCdAECwCH1ugAA/ulX48IHw9vxcIFdPa0zuFMI3sb5hYNFOYBPe5aubx8NHZvV5A1iMwCsn72wWj8bV4RCCulkOaAA',
  'hero-night': 'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAAAQAgCdASoQAAsAA4BaJbACdAEObyY0OPwIAP72yzN/YwRU+gqwcllO8vVo3h8ZUPQwb1XyCmG8RvcunY2WN8vSGPGLzbIMDFfdNeW+oCf/UEvVN3p+szFmhZqrO4AAAAA=',
  'hero-aerial': 'data:image/webp;base64,UklGRloAAABXRUJQVlA4IE4AAADwAQCdASoQAAsAA4BaJaAC7ACp97Th+AAA/Xg3QfkKEmAU7StYczpTiIEncWDxQvFRiMyDg/DDeildHzYahGHzPk2IRpBwRzNoblPgAAA=',
  'hero-interior': 'data:image/webp;base64,UklGRmIAAABXRUJQVlA4IFYAAAAQAgCdASoQAAsAA4BaJQBOgBusv8PRHweAAP7b6Jle1rmDb0CwwagH/Fp5K/Rdzf3YAeO4n3ha831mRv+8D7UQF0jW4XweSQV6kINrT03Q8qcTSWAAAA==',
  'hero-bath': 'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAADwAQCdASoQAAsAA4BaJagCdAEPAaAtn6AA/uxL2G2HfQbH6WdV8TO51m6B0hrp8WYcjd//DVavRvKIZDYRpEzk0qV9h00hPYUlB0GmtFRMoAAA',
  'temple': 'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAADwAQCdASoQAAsAA4BaJQBOgBbtXaK2XvAA/lXi+9kQFZ7EalrmB5UlSqxs5YzmLrU3LAmOSR1DUHVqQMJyAsXRAXDe3gNxGUMzJGhEeKCHAAAA',
  'kecak': 'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAAAQAgCdASoQAAsAA4BaJQBOgCPQIkWE6xgAAPzmGomruI4F/oiGHtm2sInLfWIqy/2lcRrA/tVjVjn11Xb/ysxXcFf/aasi/+Jb77VL9zJvOAAA',
  'surf': 'data:image/webp;base64,UklGRlgAAABXRUJQVlA4IEwAAADQAQCdASoQAAsAA4BaJaACdACRIi43AAD+5pRDrusbekcMITO/YZbJ58rxwI9Z4qgy/s+xfaH193dRT0UxAYxoLmN5DzGUkuMygwAA',
  'cafes': 'data:image/webp;base64,UklGRmAAAABXRUJQVlA4IFQAAABQAgCdASoQAAsAA4BaJQBdgCbGEeeXrm2OHAAA9AGAUhdrg1ODTA/dKaHK5qD+KcEKbEe0p2Q5ZnLHNCN+7tc2FOpsutnUvRMhVaw79TXLTyR0AAA=',
  'wellness': 'data:image/webp;base64,UklGRpIAAABXRUJQVlA4IIYAAADwAwCdASoQABgAPu1iqU2ppaOiMAgBMB2JQBOgAy5XGxtgdLiCgkoAAP6QkNcTthlHnL8OZAnaU8h5lEDjKK3omAS+tASIzeBzy5ehSoAFOqY2XSVPx8WSNVxd6suIbOeBv34voWLf+RWdTJkfQpgeo4FnzAXdFO8WDTlkMPwyplFkIjAAAA==',
  'nightlife': 'data:image/webp;base64,UklGRmIAAABXRUJQVlA4IFYAAABQAgCdASoQAAwAA4BaJYgCdEf/ggcguXWmvAAA/ienfiUITb8XVd5o5Fw+UCyFI3PnRS9H6u+SVpUt87HETUEgNXvOCMoMZqBu+M6FBg9kg7Rm2tAAAA==',
  'transport': 'data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAADwAQCdASoQAAsAA4BaJbACdADz9Qua8gAA+VKY0tscNmjcPF+qsFyeMMajQfgo7qj2tyi69dt4XmAJu1DAn9mNgvw4kvnss+/AAJggURn9WWtbTaIkt0+Ei8ApFUg/TGDoAA==',
  'process-sketch': 'data:image/webp;base64,UklGRkQAAABXRUJQVlA4IDgAAABwAQCdASoQAAwAA4BaJZycAABlYAD+81nt4ZhcL5W3+1XLNiiWv+tOk/9rPvfndm5hmxoYxGQAAA==',
  'process-render': 'data:image/webp;base64,UklGRlQAAABXRUJQVlA4IEgAAADQAQCdASoQAAsAA4BaJZwAAxPAv5tKAAD+tTRQghJPbSNJZ4xcb3a/PHICr1cbLiFD3SbjoNMU++g2fWAueTqQDukCqdIQUAA=',
  'process-built': 'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAABQAgCdASoQAAsAA4BaJQBOgMW+4KyEztr2K0AA/t+mniqTHuMFij9ZGgs+xd0YkrvkAWHrbH0n62fruHR5PcrnKfhKLHreMhXHG7W+XZJy244+b/ONhKGDBKDf1p9ZIAA=',
  'dusk-hero': 'data:image/webp;base64,UklGRm4AAABXRUJQVlA4IGIAAAAwAgCdASoQAAsAA4BaJbACdADhmEl0mHQJQAD+qrneIBnRg4FRMjjujUyVYu45/4w2nchpgP3myyOwHEHn3RjedqNfoGiS1PYPQFxZJqosHD8Ym2wpRo0IlfrHjh1+jVAAAA==',
  'dusk-aerial': 'data:image/webp;base64,UklGRngAAABXRUJQVlA4IGwAAACQAgCdASoQAAsAA4BaJbACdH8AgsSxxQYo8GlJQAD+vJ01MvF+zuL8mCU1qDPembeLil3XTUiOAdla4YAORxggw+70TakszWscqYebg6ZXI+5okqVOLIEWkIWt1mGbqCygcruQQHeXXxwAAAA=',
  'dusk-lanterns': 'data:image/webp;base64,UklGRnIAAABXRUJQVlA4IGYAAAAQAgCdASoQAAsAA4BaJbACdH8AFkOc1ugAAP1THR+XYfy8AIGwmhBM8lHPZ1zDxKSviEtfWXgRpNlKmKAIYy7asnZbVPS9rXPfb6Eb/dasNrTKTfAaLhu8hm+2t8F5T3sFGeFAAAA=',
  'welcome-towel': 'data:image/webp;base64,UklGRlYAAABXRUJQVlA4IEoAAADQAQCdASoQAAsAA4BaJbACdAELgEE+AAD+52pjZD6rLzfmShvU6WEKL4lUABeYi4y7ghEMNGSnddEivpHeAuJ+yx27pRac+iAAAA==',
  'dining-spread': 'data:image/webp;base64,UklGRmQAAABXRUJQVlA4IFgAAAAQAgCdASoQAAsAA4BaJZACdAD0YAhCc4IAAP5ahN0dDBuNpzRyYfxHC3I1MRNcsUuRSCBxy0cnGC/ECp0CLibtTzNJpQA5uhZNu6/Xk+XN2ksalLpGVoAA',
  'dusk-facade': 'data:image/webp;base64,UklGRnYAAABXRUJQVlA4IGoAAAAwAgCdASoQAAsAA4BaJagCdH8AgrjGXl/hAADOL5Ht/ZqR4A3zFDCsn1rIp1F0ssvOE8ZFdgzz7LY6OwiIGoZAyaSKqGFQWPeAdOwisB2XKUoNKGeWxR3GY/mvGwz/JiQ6TUhOaqcZIqwA',
  'dusk-pool': 'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAAAwAgCdASoQAAsAA4BaJbACdAEVc71eQ70tMAD+4U5cHnSP1I7clwOy4eaSe30kzMePJVYBHMXVlaHOa+xfds5lsCpC3t34IoSvC24re4phmjI4e/WXq1ih1gtvjIvUkm5waAAA',
  'entrance': 'data:image/webp;base64,UklGRnAAAABXRUJQVlA4IGQAAADwAQCdASoQAAsAA4BaJZgCdAYwTgVsXwAA+6U7rPzN8KBtUHz7WwnuDslkm/C/1Uo9MUJgId5Pi9fWaBbSzN34NmhOKxQTrdRSe/EEwllVdk6znVTS48mFE/hcs7znB2EYuAAA',
  'breakfast': 'data:image/webp;base64,UklGRnYAAABXRUJQVlA4IGoAAACwAQCdASoQAAsAA4BaJZACdACQDBSAAP7y6l6qN1yk8iVsTiXGEGoX813cLibsctvnzTxE5ExEQuYuylXCP7kgqJmE81V5/+77IRlPpysOsRYnYf7Swm++sbce/A8O4Kj6+lZIf3JAAAAA',
  'garden-buddha': 'data:image/webp;base64,UklGRmYAAABXRUJQVlA4IFoAAADQAQCdASoQAAsAA4BaJYgCdADZIjYgoAD+28c1Q47Up6n3kpUvfCrUSfNj/zouY1iV/aOATFoqhO/VIrv+4pSmIYoj1TtCngdjNNSinQ7dokMPFkxpb8C4AAA=',
}

// Maps an image path like '/images/villa-teduh/hero.webp' to its blur data URL.
export function blurFor(src?: string): string | undefined {
  if (!src) return undefined
  const name = src.split('/').pop()?.replace(/\.[^.]+$/, '')
  return name ? BLURS[name] : undefined
}
