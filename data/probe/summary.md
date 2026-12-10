# ChainGravity Day-1 Cross-Chain Data Probe Summary

- **Generated at:** 2026-12-10T07:58:08.866Z
- **Gate result:** **PASS** (60 / 30 required qualifying coins)
- **Pass criteria (per side):** token HTTP 200, top pool reserve >= $10,000, holders_chart >= 14 points, top-pool daily OHLCV >= 30 candles. Coin qualifies if Solana side + >=1 non-Solana side qualify.

## Counts

| Metric | Value |
| --- | ---: |
| Candidates (Solana + >=1 mapped chain) | 1893 |
| Probed (top by market cap) | 150 |
| Qualified coins | 60 |
| Qualified (home platform != solana) | 47 |
| Qualified (home platform == solana) | 12 |
| Qualified (home platform == null) | 1 |
| Total API + RPC calls | 2937 |
| Failed calls | 146 |

## Qualified Coins (60)

| Symbol | Home Platform | Solana Top-Pool Reserve | Best Other Chain (Top-Pool Reserve) | Solana Share (Fetched Total Reserve) | Solana Holders (Last) | Best Other Holders (Last) | Holders Chart Depth (Days / Side) |
| --- | --- | ---: | --- | ---: | ---: | ---: | --- |
| USDS | ethereum | $625,626.48 | eth ($99,610,130.48) | 0.29% | 11,712 | 17,904 | solana: 749d, eth: 791d, base: 728d, arbitrum: 504d |
| LINK | ethereum | $35,564.1 | eth ($11,117,339.67) | 0.44% | 6,735 | 928,554 | solana: 567d, eth: 791d, bsc: 791d, polygon_pos: 791d |
| WBTC | ethereum | $40,162.84 | eth ($36,862,387.89) | 0.10% | 7,528 | 205,617 | solana: 581d, eth: 791d, optimism: 791d, unichain: 546d |
| CBBTC | ethereum | $3,482,109.11 | eth ($58,296,953.48) | 6.67% | 83,085 | 89,124 | solana: 763d, eth: 791d, base: 791d, robinhood: 105d |
| USDE | ethereum | $2,172,751.95 | eth ($26,044,858.33) | 16.53% | 10,403 | 47,234 | solana: 791d, eth: 791d, mantle: n/a, berachain: 672d |
| USDG | solana | $18,670,438.92 | eth ($19,963,952.96) | 23.57% | 30,861 | 10,589 | solana: 644d, robinhood: 147d, eth: 539d, x-layer: n/a |
| PYUSD | ethereum | $15,854,357.14 | eth ($99,610,130.48) | 18.45% | 59,327 | 116,408 | solana: 791d, eth: 791d, stellar: n/a, arbitrum: 350d |
| USDY | ethereum | $2,929,729.92 | sui-network ($2,026,940.05) | 34.84% | 8,823 | 5,371 | solana: 791d, sui-network: 98d, sei-evm: n/a, eth: 791d |
| USD1 | binance-smart-chain | $9,953,843.24 | eth ($10,058,830.51) | 52.14% | 37,496 | 42,656 | solana: 476d, bsc: 609d, eth: 609d, tron: n/a |
| PAXG | ethereum | $106,631.72 | eth ($9,265,439.81) | 1.07% | 1,698 | 88,082 | solana: 168d, eth: 791d, base: 70d |
| RENDER | ethereum | $240,410.41 | eth ($236,521.02) | 51.91% | 131,861 | 93,257 | solana: 791d, eth: 791d |
| JITOSOL | solana | $2,945,387.68 | base ($1,268,741.88) | 88.00% | 181,439 | 2,090 | solana: 791d, base: 196d, katana: n/a |
| SYRUPUSDC | ethereum | $4,970,765.92 | monad ($5,037,503.71) | 30.80% | 4,070 | 99 | solana: 553d, monad: 182d, eth: 742d, base: 427d |
| EURC | ethereum | $454,780.62 | eth ($5,476,386.75) | 8.88% | 64,335 | 28,915 | solana: 791d, eth: 791d, base: 791d, avax: 791d |
| CAKE | binance-smart-chain | $47,628.61 | bsc ($13,578,933.25) | 0.44% | 4,296 | 1,897,344 | solana: 518d, bsc: 791d, base: 791d, eth: 791d |
| FBTC | ethereum | $1,789,620.29 | eth ($1,697,904.22) | 30.76% | 53 | 665 | solana: 308d, mantle: n/a, eth: 791d, base: 735d |
| PRIME | solana | $9,666,269.6 | eth ($4,981,524.41) | 63.84% | 1,712 | 264 | solana: 364d, eth: 196d, tempo: n/a, base: 7d |
| STRK | ethereum | $225,071.23 | eth ($32,283.35) | 11.46% | 14,524 | 38,350 | solana: 329d, starknet-alpha: n/a, eth: 791d |
| REUSD | ethereum | $773,249.33 | eth ($25,196,480.61) | 7.09% | 239 | 926 | solana: 126d, eth: 560d, arbitrum: 245d, avax: 497d |
| APXUSD | ethereum | $6,942,125.95 | eth ($14,397,658.33) | 32.04% | 179 | 1,892 | solana: 126d, eth: 196d, base: 252d, bsc: 203d |
| SPX | ethereum | $1,355,486.29 | eth ($7,233,774.14) | 34.45% | 78,265 | 49,827 | solana: 791d, eth: 791d, base: 791d, avax: 504d |
| LBTC | ethereum | $486,089.49 | eth ($6,681,250.35) | 0.48% | 498 | 23,253 | solana: 469d, eth: 791d, starknet-alpha: n/a, katana: n/a |
| PENGU | solana | $1,898,997.23 | robinhood ($83,980.49) | 94.00% | 562,367 | 1,138 | solana: 721d, robinhood: 105d, abstract: n/a, bsc: 672d |
| WLFI | ethereum | $15,587.02 | eth ($610,357.89) | 22.80% | 31,212 | 98,431 | solana: 469d, eth: 525d, bsc: 462d |
| VIRTUAL | ethereum | $525,962.73 | base ($1,524,650.63) | 10.34% | 28,853 | 1,055,548 | solana: 672d, base: 791d, robinhood: 147d, eth: 791d |
| BONK | solana | $187,180.83 | bsc ($65,058.09) | 92.76% | 1,015,204 | 58,227 | solana: 791d, bsc: 791d, eth: 791d, arbitrum: 791d |
| SOON | solana | $18,976.71 | bsc ($437,042.15) | 25.96% | 18,134 | 11,266 | solana: 567d, bsc: 567d, base: 567d, hyperliquid: n/a |
| GEOD | polygon-pos | $277,848.69 | polygon_pos ($374,786.98) | 46.69% | 47,409 | 17,313 | solana: 777d, polygon_pos: 791d |
| APYUSD | ethereum | $6,942,125.95 | eth ($14,397,658.33) | 25.93% | 154 | 1,461 | solana: 112d, eth: 196d, base: 245d, bsc: 203d |
| BORG | ethereum | $324,816.23 | eth ($63,640.95) | 92.40% | 3,514 | 2,144 | solana: 791d, eth: 791d, nrg: n/a |
| XAUT0 | hyperevm | $434,323.78 | bsc ($1,201,486.51) | 34.77% | 7,132 | 80,180 | solana: 420d, bsc: 259d, ton: 553d, hyperevm: n/a |
| ZAMA | ethereum | $77,248.07 | bsc ($504,790.73) | 26.23% | 2,344 | 3,770 | solana: 308d, bsc: 308d, eth: 315d |
| STRCX | ethereum | $220,655.23 | eth ($52,093.94) | 97.28% | 4,727 | 3,854 | solana: 350d, eth: 196d |
| FLUID | ethereum | $209,767.04 | eth ($2,292,533.23) | 24.72% | 461 | 11,979 | solana: 476d, eth: 791d, polygon_pos: 791d, base: 525d |
| USELESS | solana | $2,341,683.73 | bsc ($386,737.76) | 91.29% | 71,225 | 3,428 | solana: 581d, bsc: 511d |
| CHZ | ethereum | $42,227.23 | base ($151,248.16) | 7.06% | 516 | 1,368 | solana: 224d, base: 224d, eth: 791d |
| NPC | ethereum | $421,872.26 | eth ($2,445,505.42) | 11.77% | 3,522 | 20,566 | solana: 791d, eth: 791d, base: 791d, bsc: 791d |
| XAUM | ethereum | $128,999.2 | bsc ($408,986.59) | 11.54% | 323 | 2,904 | solana: 294d, bsc: 791d, arc: 84d, sui-network: n/a |
| UNIBTC | ethereum | $201,410.71 | berachain ($2,805,051.19) | 0.06% | 40 | 1,879 | solana: 448d, rootstock: n/a, hemi: n/a, berachain: 672d |
| GALA | ethereum | $55,902.64 | eth ($20,644.51) | 22.56% | 676 | 208,058 | solana: 616d, galachain: n/a, eth: 791d |
| FIGHT | solana | $128,700.8 | bsc ($1,613,378.26) | 5.45% | 5,287 | 25,299 | solana: 322d, bsc: 322d |
| PEAQ | peaq | $165,311.28 | bsc ($411,889.18) | 47.04% | 1,902 | 10,294 | solana: 98d, bsc: 518d, eth: 518d, base: 322d |
| HYPE | unichain | $2,218,328.14 | unichain ($6,877,725.92) | 43.68% | 87,164 | 4,830 | solana: 427d, unichain: 476d, base: 420d |
| W | solana | $94,219.28 | eth ($65,336.05) | 84.47% | 99,895 | 9,542 | solana: 791d, eth: 791d, base: 791d, arbitrum: 791d |
| APE | n/a | $36,823.24 | polygon_pos ($70,028.09) | 62.27% | 9,916 | 11,052 | solana: 455d, eth: 791d, polygon_pos: 791d, bsc: 420d |
| CHIP | arbitrum-one | $267,956.79 | arbitrum ($1,113,864.11) | 20.77% | 1,427 | 7,366 | solana: 231d, arbitrum: 252d, base: 231d, eth: 231d |
| BABYDOGE | binance-smart-chain | $119,455.81 | bsc ($5,272,048.06) | 1.98% | 15,127 | 1,932,958 | solana: 742d, bsc: 651d, eth: 791d, ton: 567d |
| SUSHI | ethereum | $1,685,614.75 | eth ($599,968.46) | 0.36% | 817 | 121,687 | solana: 791d, eth: 791d, one: n/a, robinhood: 147d |
| TURBO | ethereum | $12,898.91 | eth ($47,620.93) | 31.79% | 9,288 | 69,785 | solana: 791d, eth: 791d |
| USDU | solana | $2,520,530.74 | bsc ($706,227.24) | 78.30% | 782 | 14,654 | solana: 504d, bsc: 364d |
| ARX | solana | $351,672.98 | bsc ($244,760.8) | 22.38% | 4,031 | 42,334 | solana: 175d, bsc: 175d |
| HOLO | binance-smart-chain | $38,829.95 | bsc ($293,407.85) | 14.61% | 2,377 | 9,730 | solana: 455d, bsc: 455d |
| BIO | ethereum | $194,100.45 | base ($231,482.44) | 22.32% | 9,282 | 28,768 | solana: 700d, base: 630d, eth: 714d, bsc: 371d |
| TGBP | ethereum | $201,190.29 | base ($154,535.69) | 38.71% | 185 | 645 | solana: 301d, eth: 406d, base: 371d, bsc: 308d |
| REZ | ethereum | $12,964.65 | eth ($114,574.82) | 11.37% | 716 | 53,153 | solana: 770d, eth: 791d, base: 637d |
| LION | cronos | $239,829.94 | cro ($1,167,027.17) | 14.49% | 4,931 | 10,332 | solana: 644d, cro: 644d, arbitrum: 497d |
| REKT | ethereum | $32,452.3 | eth ($562,608.39) | 6.11% | 3,149 | 22,578 | solana: 546d, eth: 749d, bsc: 539d, base: 714d |
| MPLX | solana | $1,775,060.58 | bsc ($493,933.48) | 81.72% | 27,480 | 707 | solana: 791d, bsc: 553d |
| SBC | ethereum | $100,449.12 | base ($102,291.95) | 25.13% | 363 | 1,818 | solana: 434d, base: 791d, polygon_pos: 784d, eth: 749d |
| DEGEN | base | $57,634.13 | base ($290,846.08) | 22.93% | 1,260 | 1,193,062 | solana: 693d, base: 791d, robinhood: 140d, eth: 735d |

## Non-Qualified Coins (90)

| Symbol | Coin ID | Home Platform | Market Cap | Main Reason |
| --- | --- | --- | ---: | --- |
| USDT | tether | ethereum | $171,841,306,143 | solana:lowPoolOhlcv(4) |
| USDC | usd-coin | ethereum | $69,884,873,993 | solana:lowPoolOhlcv(6) |
| USYC | hashnote-usyc | ethereum | $2,219,765,772 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); bsc:noTopPool; bsc:lowHolders(11); bsc:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null) |
| BUIDL | blackrock-usd-institutional-digital-liquidity-fund | ethereum | $2,003,336,295 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); bsc:noTopPool; bsc:lowHolders(7); bsc:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); polygon_pos:noTopPool; polygon_pos:lowPoolOhlcv(0,status=null) |
| OUSD | open-usd | ethereum | $1,507,002,679 | solana:lowHolders(11); tempo:lowHolders(0); base:lowHolders(11); eth:lowReserve(3455); eth:lowHolders(10) |
| AAVE | aave | ethereum | $1,445,588,322 | solana:lowPoolOhlcv(20) |
| ENA | ethena | ethereum | $1,360,836,121 | solana:lowPoolOhlcv(20) |
| USDGO | usdgo | solana | $970,924,381 | solana:lowHolders(9); eth:noTopPool; eth:lowHolders(6); eth:lowPoolOhlcv(0,status=null); morph-l2:noTopPool; morph-l2:lowHolders(0); morph-l2:lowPoolOhlcv(0,status=null) |
| SUSDE | ethena-staked-usde | ethereum | $948,325,003 | solana:lowReserve(1983) |
| USTB | superstate-short-duration-us-government-securities-fund-ustb | ethereum | $802,847,510 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); plume-network:noTopPool; plume-network:lowHolders(0); plume-network:lowPoolOhlcv(0,status=null) |
| SOFID | sofiusd | ethereum | $708,619,411 | solana:lowReserve(null); eth:noTopPool; eth:lowHolders(8); eth:lowPoolOhlcv(0,status=null) |
| JUP | jupiter-exchange-solana | solana | $686,085,800 | unichain:lowReserve(57); unichain:lowPoolOhlcv(9) |
| JAAA | janus-henderson-anemoy-aaa-clo-fund | ethereum | $613,208,788 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowHolders(12); eth:lowPoolOhlcv(0,status=null); avax:noTopPool; avax:lowHolders(7); avax:lowPoolOhlcv(0,status=null); base:noTopPool; base:lowHolders(6); base:lowPoolOhlcv(0,status=null) |
| INJ | injective-protocol | ethereum | $529,862,132 | solana:lowHolders(13) |
| SUSDAI | susdai | arbitrum-one | $400,076,238 | solana:lowHolders(11) |
| PYTH | pyth-network | solana | $338,562,470 | manta-pacific:noTopPool; manta-pacific:lowHolders(0); manta-pacific:lowPoolOhlcv(0,status=null) |
| USDTB | usdtb | ethereum | $318,780,435 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null) |
| OUSG | ousg | ethereum | $306,749,866 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); polygon_pos:noTopPool; polygon_pos:lowHolders(1); polygon_pos:lowPoolOhlcv(0,status=null) |
| SOLVBTC | solv-btc | ethereum | $282,690,585 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| FDUSD | first-digital-usd | ethereum | $254,679,734 | solana:lowReserve(7326) |
| ONYC | onyc | solana | $247,377,978 | eth:noTopPool; eth:lowHolders(2); eth:lowPoolOhlcv(0,status=null) |
| WYLDS | hastra-wrapped-ylds | solana | $227,058,003 | solana:lowReserve(709); base:noTopPool; base:lowHolders(2); base:lowPoolOhlcv(0,status=null); ink:noTopPool; ink:lowHolders(0); ink:lowPoolOhlcv(0,status=null) |
| OHM | olympus | ethereum | $218,943,687 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null) |
| EURCV | societe-generale-forge-eurcv | ethereum | $185,762,246 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null) |
| GTBTC | gate-wrapped-btc | binance-smart-chain | $168,686,048 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); abstract:lowReserve(6895); abstract:lowHolders(0); base:lowReserve(5); base:lowPoolOhlcv(3); bsc:noTopPool; bsc:lowHolders(7); bsc:lowPoolOhlcv(0,status=null) |
| NOPAL | nest-blackopal-liquidstone-ii-vault | ethereum | $165,357,314 | eth:noTopPool; eth:lowPoolOhlcv(0,status=null); plume-network:noTopPool; plume-network:lowHolders(0); plume-network:lowPoolOhlcv(0,status=null) |
| AUSD | agora-dollar | ethereum | $146,095,765 | solana:lowPoolOhlcv(7) |
| TBTC | tbtc | ethereum | $139,827,547 | solana:lowPoolOhlcv(8) |
| GOMINING | gmt-token | ethereum | $135,636,280 | solana:lowReserve(1124) |
| NVDAX | nvidia-xstock | arbitrum-one | $128,088,521 | x-layer:noTopPool; x-layer:lowHolders(0); x-layer:lowPoolOhlcv(0,status=null); eth:lowReserve(3634); eth:lowPoolOhlcv(7); bsc:lowReserve(2720); bsc:lowPoolOhlcv(9) |
| WIF | dogwifcoin | solana | $119,521,355 | unichain:noTopPool; unichain:lowPoolOhlcv(0,status=null) |
| AUTO | hastra-auto | solana | $108,766,010 | base:noTopPool; base:lowHolders(2); base:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowHolders(8); eth:lowPoolOhlcv(0,status=null); ink:noTopPool; ink:lowHolders(0); ink:lowPoolOhlcv(0,status=null) |
| CRCLX | circle-xstock | solana | $105,122,719 | bsc:lowReserve(13); eth:lowReserve(14); arbitrum:noTopPool; arbitrum:lowPoolOhlcv(0,status=null) |
| WSRUSD | wrapped-savings-rusd | ethereum | $93,069,915 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); arbitrum:noTopPool; arbitrum:lowPoolOhlcv(0,status=null); world-chain:noTopPool; world-chain:lowPoolOhlcv(0,status=null) |
| CHFAU | allunity-chf | ethereum | $89,879,796 | solana:noTopPool; solana:lowHolders(13); solana:lowPoolOhlcv(0,status=null) |
| BAT | basic-attention-token | ethereum | $85,937,468 | solana:lowReserve(9870) |
| FRXUSD | frax-usd | ethereum | $85,141,423 | solana:lowReserve(360) |
| MSTRX | microstrategy-xstock | arbitrum-one | $85,018,322 | bsc:lowReserve(484); bsc:lowPoolOhlcv(2); eth:lowReserve(104); arbitrum:noTopPool; arbitrum:lowHolders(10); arbitrum:lowPoolOhlcv(0,status=null) |
| SPCXX | spacex-xstocks | ethereum | $82,427,994 | bsc:lowReserve(8288); bsc:lowPoolOhlcv(1); eth:lowReserve(4700); arbitrum:noTopPool; arbitrum:lowHolders(9); arbitrum:lowPoolOhlcv(0,status=null) |
| SPYX | sp500-xstock | arbitrum-one | $82,024,305 | eth:lowReserve(23); bsc:lowReserve(0); bsc:lowPoolOhlcv(19); arbitrum:noTopPool; arbitrum:lowHolders(8); arbitrum:lowPoolOhlcv(0,status=null) |
| QQQX | nasdaq-xstock | arbitrum-one | $79,129,634 | bsc:noTopPool; bsc:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); arbitrum:noTopPool; arbitrum:lowHolders(7); arbitrum:lowPoolOhlcv(0,status=null) |
| ACRED | apollo-diversified-credit-securitize-fund | ethereum | $76,740,842 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); aptos:noTopPool; aptos:lowHolders(0); aptos:lowPoolOhlcv(0,status=null); avax:noTopPool; avax:lowHolders(7); avax:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowHolders(12); eth:lowPoolOhlcv(0,status=null) |
| BRZ | brz | ethereum | $70,009,591 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| WM | wrappedm-by-m0 | ethereum | $68,524,285 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null); eth:lowReserve(413); arbitrum:noTopPool; arbitrum:lowPoolOhlcv(0,status=null); plume-network:noTopPool; plume-network:lowHolders(0); plume-network:lowPoolOhlcv(0,status=null) |
| GOOGLX | alphabet-xstock | arbitrum-one | $64,549,311 | bsc:lowReserve(2015); bsc:lowPoolOhlcv(1); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); ton:noTopPool; ton:lowPoolOhlcv(0,status=null) |
| DOG | dog-go-to-the-moon-rune | ordinals | $63,151,629 | starknet-alpha:noTopPool; starknet-alpha:lowHolders(0); starknet-alpha:lowPoolOhlcv(0,status=null) |
| CRCLON | circle-internet-group-ondo-tokenized-stock | ethereum | $63,137,714 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null); eth:lowPoolOhlcv(27); robinhood:lowHolders(7); robinhood:lowPoolOhlcv(16); bsc:lowReserve(4082) |
| VBILL | vaneck-treasury-fund | ethereum | $61,934,018 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowHolders(10); eth:lowPoolOhlcv(0,status=null); avax:noTopPool; avax:lowHolders(7); avax:lowPoolOhlcv(0,status=null); bsc:noTopPool; bsc:lowHolders(7); bsc:lowPoolOhlcv(0,status=null) |
| IVVON | ishares-core-s-p-500-etf-ondo-tokenized-etf | ethereum | $61,813,981 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null); bsc:noTopPool; bsc:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); hyperevm:noTopPool; hyperevm:lowHolders(0); hyperevm:lowPoolOhlcv(0,status=null) |
| ATH | aethir | ethereum | $57,678,217 | solana:lowReserve(2024) |
| TSLAX | tesla-xstock | arbitrum-one | $56,409,035 | eth:lowReserve(227); bsc:lowReserve(19); ton:noTopPool; ton:lowPoolOhlcv(0,status=null) |
| BRSRV | blackrock-daily-reinvestment-stablecoin-reserve-vehicle | ethereum | $50,651,144 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowHolders(6); eth:lowPoolOhlcv(0,status=null); tempo:noTopPool; tempo:lowHolders(0); tempo:lowPoolOhlcv(0,status=null) |
| SPYON | spdr-s-p-500-etf-ondo-tokenized-etf | ethereum | $49,428,223 | solana:lowPoolOhlcv(20) |
| PYBOBO | capybobo | the-open-network | $48,747,054 | ton:noTopPool; ton:lowPoolOhlcv(0,status=null); kaia:noTopPool; kaia:lowHolders(0); kaia:lowPoolOhlcv(0,status=null) |
| XSOLVBTC | solv-protocol-solvbtc-bbn | binance-smart-chain | $44,883,391 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); berachain:noTopPool; berachain:lowPoolOhlcv(0,status=null); bob-network:lowReserve(6211); bob-network:lowHolders(0); rootstock:noTopPool; rootstock:lowHolders(0); rootstock:lowPoolOhlcv(0,status=null) |
| QQQON | invesco-qqq-etf-ondo-tokenized-etf | ethereum | $43,672,914 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null); eth:lowPoolOhlcv(18); robinhood:lowHolders(7); robinhood:lowPoolOhlcv(19); bsc:lowReserve(4103) |
| WXRP | hex-trust-wrapped-xrp | ethereum | $40,713,470 | eth:noTopPool; eth:lowHolders(6); eth:lowPoolOhlcv(0,status=null); hyperevm:noTopPool; hyperevm:lowHolders(4); hyperevm:lowPoolOhlcv(0,status=null); optimism:noTopPool; optimism:lowHolders(7); optimism:lowPoolOhlcv(0,status=null) |
| STRCON | strategy-stretch-preferred-ondo-tokenized | ethereum | $39,200,712 | solana:noTopPool; solana:lowHolders(9); solana:lowPoolOhlcv(0,status=null); eth:lowReserve(1079); eth:lowPoolOhlcv(21); bsc:noTopPool; bsc:lowPoolOhlcv(0,status=null) |
| ZIG | zignaly | ethereum | $39,096,957 | solana:lowReserve(310) |
| XBTC | okx-wrapped-btc | aptos | $38,645,753 | x-layer:lowHolders(0); sui-network:lowHolders(0); aptos:lowHolders(0) |
| RIF | rif-token | rootstock | $37,964,500 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); rootstock:lowHolders(0); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); base:noTopPool; base:lowHolders(12); base:lowPoolOhlcv(0,status=null) |
| BLKGRWON | ondo-high-growth-powered-by-blackrock | ethereum | $37,256,525 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); eth:lowReserve(201); eth:lowHolders(11); eth:lowPoolOhlcv(6); bsc:noTopPool; bsc:lowHolders(8); bsc:lowPoolOhlcv(0,status=null) |
| XUSD | straitsx-xusd | ethereum | $37,189,012 | solana:noTopPool; solana:lowHolders(3); solana:lowPoolOhlcv(0,status=null); eth:lowReserve(2277); eth:lowPoolOhlcv(5); bsc:lowReserve(300); monad:noTopPool; monad:lowHolders(2); monad:lowPoolOhlcv(0,status=null) |
| T | threshold-network-token | ethereum | $37,188,166 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| UP | unitas | binance-smart-chain | $35,218,742 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| CX | cortex-2 | ethereum | $34,177,381 | solana:lowReserve(461); eth:noTopPool; eth:lowPoolOhlcv(0,status=null); base:lowReserve(743); arbitrum:noTopPool; arbitrum:lowPoolOhlcv(0,status=null) |
| NVDAON | nvidia-ondo-tokenized-stock | ethereum | $33,329,799 | solana:lowReserve(null); eth:lowPoolOhlcv(9); bsc:lowPoolOhlcv(29); robinhood:lowHolders(7) |
| BLESS | bless-2 | solana | $30,815,614 | solana:lowReserve(2316) |
| DEP | deapcoin | ethereum | $28,140,718 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null) |
| ANTX | anthropic-xstock | arbitrum-one | $25,911,903 | solana:lowHolders(4); solana:lowPoolOhlcv(22); eth:lowHolders(5); eth:lowPoolOhlcv(11); bsc:lowReserve(3509); bsc:lowHolders(4); bsc:lowPoolOhlcv(12); ink:noTopPool; ink:lowHolders(0); ink:lowPoolOhlcv(0,status=null) |
| TSLAON | tesla-ondo-tokenized-stock | ethereum | $25,451,226 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| INTCX | intel-xstock | arbitrum-one | $24,694,612 | eth:noTopPool; eth:lowHolders(13); eth:lowPoolOhlcv(0,status=null); bsc:noTopPool; bsc:lowHolders(11); bsc:lowPoolOhlcv(0,status=null); arbitrum:noTopPool; arbitrum:lowHolders(7); arbitrum:lowPoolOhlcv(0,status=null) |
| SGOVON | ishares-0-3-month-treasury-bond-etf-ondo-tokenized-etf | ethereum | $24,565,060 | solana:lowReserve(null); solana:lowPoolOhlcv(23) |
| MUON | micron-technology-ondo-tokenized-stock | ethereum | $24,076,806 | solana:lowReserve(1762) |
| SECZ | securitize-corp | avalanche | $23,631,531 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); avax:noTopPool; avax:lowHolders(7); avax:lowPoolOhlcv(0,status=null) |
| GOOGLON | alphabet-class-a-ondo-tokenized-stock | ethereum | $22,229,799 | solana:lowReserve(2281) |
| SNDKX | sandisk-corporation-xstock | ethereum | $21,717,636 | eth:lowReserve(78); eth:lowPoolOhlcv(17); ink:noTopPool; ink:lowHolders(0); ink:lowPoolOhlcv(0,status=null) |
| SLVON | ishares-silver-trust-ondo-tokenized-stock | ethereum | $21,271,675 | solana:lowReserve(7); solana:lowPoolOhlcv(1) |
| USDP | paxos-standard | ethereum | $20,741,228 | solana:lowReserve(37) |
| MAG7XON | ondo-magnificent-7-and-crypto-portfolio | ethereum | $20,114,397 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); eth:lowReserve(197); eth:lowHolders(6); eth:lowPoolOhlcv(7); bsc:noTopPool; bsc:lowHolders(6); bsc:lowPoolOhlcv(0,status=null) |
| FRAX | frax-share | ethereum | $20,045,773 | solana:lowReserve(2) |
| TLTON | ishares-20-year-treasury-bond-etf-ondo-tokenized-etf | ethereum | $19,610,016 | solana:lowReserve(null); solana:lowPoolOhlcv(11) |
| WOO | woo-network | ethereum | $19,015,810 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| HINC | neuberger-securitize-high-income-tokenized-fund | ethereum | $18,413,081 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); avax:noTopPool; avax:lowHolders(6); avax:lowPoolOhlcv(0,status=null); eth:noTopPool; eth:lowHolders(6); eth:lowPoolOhlcv(0,status=null); sui-network:noTopPool; sui-network:lowHolders(0); sui-network:lowPoolOhlcv(0,status=null) |
| HIMSON | hims-hers-health-ondo-tokenized-stock | ethereum | $18,249,427 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null); eth:lowPoolOhlcv(15); bsc:lowReserve(949) |
| CADD | cad-digital | ethereum | $17,959,689 | solana:lowHolders(12) |
| SPCXON | spacex-ondo-tokenized-stock | ethereum | $17,743,776 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |
| BRAINON | ondo-ai-leaders-portfolio | ethereum | $17,272,687 | solana:noTopPool; solana:lowHolders(2); solana:lowPoolOhlcv(0,status=null); bsc:noTopPool; bsc:lowHolders(10); bsc:lowPoolOhlcv(0,status=null); eth:lowReserve(398); eth:lowHolders(12); eth:lowPoolOhlcv(14) |
| IEFAON | ishares-core-msci-eafe-etf-ondo-tokenized-etf | ethereum | $16,698,262 | solana:noTopPool; solana:lowHolders(6); solana:lowPoolOhlcv(0,status=null); eth:lowReserve(372); eth:lowPoolOhlcv(15); bsc:lowReserve(1); bsc:lowPoolOhlcv(11) |
| CARV | carv | base | $16,272,072 | solana:noTopPool; solana:lowPoolOhlcv(0,status=null) |

## Holders Chart Depth Stats per Network

| Network | Fetched Sides | Sides w/ >=2 Points | Min Days | Median Days | Max Days |
| --- | ---: | ---: | ---: | ---: | ---: |
| solana | 150 | 150 | 7d | 395.5d | 791d |
| eth | 123 | 123 | 7d | 609d | 791d |
| bsc | 67 | 67 | 21d | 406d | 791d |
| base | 46 | 46 | 7d | 609d | 791d |
| arbitrum | 24 | 24 | 182d | 500.5d | 791d |
| robinhood | 13 | 13 | 42d | 42d | 147d |
| avax | 11 | 11 | 35d | 497d | 791d |
| polygon_pos | 10 | 9 | 595d | 791d | 791d |
| ton | 6 | 6 | 322d | 469d | 791d |
| sui-network | 5 | 2 | 98d | 98d | 98d |
| ink | 5 | 0 | n/a | n/a | n/a |
| hyperevm | 5 | 3 | 21d | 21d | 21d |
| unichain | 4 | 4 | 364d | 469d | 546d |
| tempo | 4 | 0 | n/a | n/a | n/a |
| optimism | 3 | 3 | 238d | 791d | 791d |
| mantle | 3 | 0 | n/a | n/a | n/a |
| berachain | 3 | 3 | 672d | 672d | 672d |
| x-layer | 3 | 0 | n/a | n/a | n/a |
| plume-network | 3 | 0 | n/a | n/a | n/a |
| starknet-alpha | 3 | 0 | n/a | n/a | n/a |
| rootstock | 3 | 0 | n/a | n/a | n/a |
| tron | 2 | 0 | n/a | n/a | n/a |
| near | 2 | 0 | n/a | n/a | n/a |
| stellar | 2 | 0 | n/a | n/a | n/a |
| plasma | 2 | 0 | n/a | n/a | n/a |
| katana | 2 | 0 | n/a | n/a | n/a |
| monad | 2 | 2 | 7d | 94.5d | 182d |
| abstract | 2 | 0 | n/a | n/a | n/a |
| arc | 2 | 1 | 84d | 84d | 84d |
| aptos | 2 | 0 | n/a | n/a | n/a |
| one | 2 | 0 | n/a | n/a | n/a |
| sei-evm | 1 | 0 | n/a | n/a | n/a |
| morph-l2 | 1 | 0 | n/a | n/a | n/a |
| injective | 1 | 0 | n/a | n/a | n/a |
| manta-pacific | 1 | 0 | n/a | n/a | n/a |
| xrpl | 1 | 0 | n/a | n/a | n/a |
| immutable-zkevm | 1 | 0 | n/a | n/a | n/a |
| hyperliquid | 1 | 0 | n/a | n/a | n/a |
| nrg | 1 | 0 | n/a | n/a | n/a |
| world-chain | 1 | 1 | 357d | 357d | 357d |
| fraxtal | 1 | 0 | n/a | n/a | n/a |
| hemi | 1 | 0 | n/a | n/a | n/a |
| galachain | 1 | 0 | n/a | n/a | n/a |
| kaia | 1 | 0 | n/a | n/a | n/a |
| bob-network | 1 | 0 | n/a | n/a | n/a |
| zigchain | 1 | 0 | n/a | n/a | n/a |
| cro | 1 | 1 | 644d | 644d | 644d |

## Token-Level vs Pool-Level Daily OHLCV Availability

Across **530** fetched sides with token HTTP 200:

| Metric | Count |
| --- | ---: |
| Token OHLCV >= 1 candle | 390 |
| Token OHLCV >= 30 candles | 344 |
| Top-pool OHLCV >= 1 candle | 390 |
| Top-pool OHLCV >= 30 candles | 347 |
| Both >= 30 candles | 340 |
| Only token OHLCV >= 30 candles | 4 |
| Only pool OHLCV >= 30 candles | 7 |
| Neither >= 30 candles | 179 |

## Liquidity-Mint Sanity Check (`altSolanaMint`)

- **Total `altSolanaMint` hits:** 71 (out of 150 probed coins)
- **Hits among qualified coins:** 25
- **Search errors:** 0

| Symbol | Coin ID | Qualified | Detail Mint Top-Pool Reserve | Alt Mint | Alt Pool Reserve |
| --- | --- | --- | ---: | --- | ---: |
| TBTC | tbtc | no | $148,313.59 | `J6b2LtnF6waqw4Scaf9RY2tkduc5FL4ke6C3ajqhbENG` | $52,220,543,514.75 |
| AAVE | aave | no | $44,451.46 | `83kw8RbTvD3192wYPfb9D3msgV2ABoEnD4hEZrUDyyVh` | $3,314,775,889.71 |
| PYUSD | paypal-usd | yes | $15,854,357.14 | `9SuoKpshLWiuDj1rgnLvMJGtPi1TrD4CYgRQgCpTuxF5` | $2,780,476,435.95 |
| CAKE | pancakeswap-token | yes | $47,628.61 | `2Syibr4EcKieM4f717yzSLMS92iJZYL4mYhAW5anxRZK` | $2,546,741,108.65 |
| HYPE | wormhole-bridged-hype | yes | $2,218,328.14 | `D9U424Wi8QQJukgppJqJ8FybbgJnvzaS1GzTH2BHWGLT` | $1,962,907,008.79 |
| RENDER | render-token | yes | $240,410.41 | `7wcT8pY4Anv31b6QyPWFcXTmLVUcBkr2S7hNDqk4Qf9r` | $1,709,140,960.7 |
| LINK | chainlink | yes | $35,564.1 | `9nDEJxwAiLgi8Q2fC3mcw6pD5TuTxcfuQvbuxphjnTs1` | $1,537,625,354.09 |
| W | wormhole | yes | $94,219.28 | `HAGmN1tbtQ6h6qSjCEWijboS3xmLBG7a2jqZ7zsQRtTn` | $1,119,842,134.16 |
| BAT | basic-attention-token | no | $9,869.54 | `CqjaL6XvobYG8D4Ty3cjtxw3ZyYfmAf3ggWnyyv2S4FB` | $1,098,974,557.55 |
| USDT | tether | no | $191,566,345.19 | `5fyacM7DQbNE48VCYKmH8y59xH1REVrZ9kEj5uyJsEcC` | $1,001,468,044.89 |
| SPX | spx6900 | yes | $1,355,486.29 | `7Y49GgpguxfDVGqHrukGPQPs8ds4rp7kayU5dYnXTLqa` | $963,381,774.36 |
| ENA | ethena | no | $53,236.34 | `ENzREZntJnjDeUeKmz3KTDuf6eiNCvnA812LZeTE2vTq` | $960,834,972.73 |
| DOG | dog-go-to-the-moon-rune | no | $23,937 | `EhD6AjTzgpBVVc9aAdVFU7ar52gAymFCYhFkMWDubCJW` | $838,769,500.62 |
| STRK | starknet | yes | $225,071.23 | `Dqi6PFh8e1uHgH6i5DntLnSse7EhQHDB3yGa4HXY1st5` | $606,627,142.96 |
| INJ | injective-protocol | no | $176,623.24 | `6VuoAxntg7nFm6RH3iyWeLWuSR4A269jvP4ko4y8P9Tv` | $459,128,974.99 |
| EURC | euro-coin | yes | $454,780.62 | `F5dpFGbZ64McLV98THWU2sWDhu75p54WssDKSKRXGtMu` | $456,422,416.14 |
| PAXG | pax-gold | yes | $106,631.72 | `8C9eVFUMvLQNFx3m9S9Fn5fHSMFjsyX17mawN7AWXegs` | $414,078,276.3 |
| USELESS | useless-3 | yes | $2,341,683.73 | `NB5XNWGrt68Kaxuq7hJRTJVcveG12uCzS5LPceSjyqU` | $318,767,615.76 |
| BRZ | brz | no | n/a | `GvmPaRxZRRZobbjU41tas3uLXbnB2d98fWEZ54Wa3JJp` | $316,616,327.94 |
| SUSHI | sushi | yes | $1,685,614.75 | `HwrzSiKK6AfYSwrSkjmhQqdVD2pwj5P3MGwbB9XuW55k` | $245,923,238.96 |
| UP | unitas | no | n/a | `ErLoMPYAvm5NkWDKepHqV2j1CJsnwV6P647a8LHUGUzs` | $214,408,534.37 |
| USD1 | usd1-wlfi | yes | $9,953,843.24 | `4WakmyVKNV4xXKpVbzf377e1wudMuWbvYXMhdWjWLDeS` | $210,569,197.42 |
| GEOD | geodnet | yes | $277,848.69 | `GC9gEK6Ye78Uc5hYSEfSneTYaFpUFcJa9tZAEE6XTpD2` | $189,269,654.74 |
| ARX | arcium | yes | $351,672.98 | `4WYuqVZ58evthod31DQAVm44JktKtjSjuq3jCfk6VDMp` | $169,393,367.44 |
| APE | apecoin | yes | $36,823.24 | `HRDRympJmUpAHC2vKH3Smi59Zih1zNqt3DrJM41FQ4TF` | $167,241,060.86 |
| RIF | rif-token | no | n/a | `86Ara29twdTjZYuQ62roAtE8mv9GLKafQpoSUMeKzw4t` | $111,645,351.62 |
| PEAQ | peaq-2 | yes | $165,311.28 | `5L6SG49fdzLjFSS3Rq9Rk2F6oQiWFKMz7S11cXwFMKUC` | $93,305,557.87 |
| EURCV | societe-generale-forge-eurcv | no | n/a | `32eJopcdoy7T32EexvRGnJVxESD9NA8VNuouQqrtwK2m` | $70,021,799.95 |
| ZIG | zignaly | no | $310.33 | `EQ3TBP7cKUYwwb3dAcJNVpfGQNUyLo1jW87NXyTp3stH` | $60,809,529.65 |
| T | threshold-network-token | no | n/a | `CwNNbkAS8NJHviamzJE6MDzqVA4XioBPQ7cn87X1zEmz` | $55,960,420.47 |
| CHIP | chip-2 | yes | $267,956.79 | `KfPqDYBN1y3W3qN5rEKUUaDY6U1pg2iAKbGuWqsErhL` | $53,977,949.86 |
| GALA | gala | yes | $55,902.64 | `7xW7DNRxKBm5t1n7wMaQ8kT5xotZ7NnSfKtCoXdeRAtE` | $23,179,520.74 |
| DEP | deapcoin | no | n/a | `7xW7DNRxKBm5t1n7wMaQ8kT5xotZ7NnSfKtCoXdeRAtE` | $23,179,520.74 |
| BLESS | bless-2 | no | $2,316.41 | `G3kgZkB76seNzxzv39AYV9c8284SdrmX5dUKAR8wWJTJ` | $20,791,165.21 |
| FIGHT | fight-2 | yes | $128,700.8 | `CoQsVXH5koYTM9jFP42iZhtUiYxFe7eK9uAgazPLc4Bo` | $11,068,947.43 |
| JUP | jupiter-exchange-solana | no | $1,412,882.36 | `JuprjznTrTSp2UFa3ZBUFgwdAmtZCq4MQCwysN55USD` | $6,976,365.99 |
| HOLO | holoworld | yes | $38,829.95 | `NwoordQo6Y3Fr8Ga86U86kNcyguroxMu6qJXWLuiZNS` | $5,051,342.58 |
| SPYX | sp500-xstock | no | $1,942,009.61 | `HZ2fyTPPZYvxz4GaTrdc533DTWEkGaQaBirJg1Z6x9za` | $4,917,154.58 |
| SPCXX | spacex-xstocks | no | $1,402,512.44 | `SPCXxcqXj6e5dJDVNovHN8744zkbhM2bYudU45BimGb` | $2,445,427 |
| WBTC | wrapped-bitcoin | yes | $40,162.84 | `3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh` | $1,302,620.63 |
| USYC | hashnote-usyc | no | n/a | `Cfpq4ZUTnbgaVJc41qJMV97e16juw29ayHBtrUrKDD4h` | $752,725.68 |
| BONK | bonk | yes | $187,180.83 | `CKfatsPMUf8SkiURsDXs7eK6GWb4Jsd6UDbs7twMCWxo` | $251,823.89 |
| ATH | aethir | no | $2,024.43 | `HfMbPyDdZH6QMaDDUokjYCkHxzjoGBMpgaUvpLWGbF5p` | $137,630.03 |
| DEGEN | degen-base | yes | $57,634.13 | `C2omVhcvt3DDY77S2KZzawFJQeETZofgZ4eNWWkXpump` | $74,862.99 |
| WLFI | world-liberty-financial | yes | $15,587.02 | `Cq16t8jRSxtQDcPyANothLYemBDkN6SVKjqSDZ99pump` | $47,778.32 |
| WOO | woo-network | no | n/a | `47NF9q76FaLAbZQmBaHeeUWYsEn4Rt4qjmh1oACipump` | $28,601.05 |
| BUIDL | blackrock-usd-institutional-digital-liquidity-fund | no | n/a | `3HfLqhtF5hR5dyBXh6BMtRaTm9qzStvEGuMa8Gx6pump` | $25,281.8 |
| SLVON | ishares-silver-trust-ondo-tokenized-stock | no | $7.34 | `QuicEPtN6QtDoMvmsWe5Xqb5da3FqBQWff7jh2cBXn7` | $12,105.23 |
| ACRED | apollo-diversified-credit-securitize-fund | no | n/a | `84mfA67WqSVoXpRQYYyVvzonRGcbyj3xKKPXmDdMpump` | $9,133.3 |
| FRAX | frax-share | no | $1.74 | `HNg5PYJmtqcmzXrv6S9zP1CDKk5BgDuyFBxbvNApump` | $7,523.32 |
| OHM | olympus | no | n/a | `Byp1y1s9GvYeaDAPaXzys1ud9Qf395aQVWBqGjhdjxzC` | $5,126.14 |
| WM | wrappedm-by-m0 | no | n/a | `6KXjdTtGqXMawUqcAypAYXCdav7rXQYZjDyejfjQpump` | $3,324.36 |
| XUSD | straitsx-xusd | no | n/a | `29mEsYq8YuoNqsnKa8y562BQucRhvnGGf77o1zp8pump` | $2,993.49 |
| MAG7XON | ondo-magnificent-7-and-crypto-portfolio | no | n/a | `26Ydo7vm2Bciah4fkaxQTgZNMcJx7B3iY2NDm1sPynde` | $2,734.44 |
| HINC | neuberger-securitize-high-income-tokenized-fund | no | n/a | `J7KwHMeFVHGNgwbDo915YTcY7uCpTJEJ6Di8nYgwMPpZ` | $2,530.54 |
| OUSG | ousg | no | n/a | `XvxnVLYbW3J3wKCPfZX4kSVUH1ka4XcsWaTmSy4pump` | $2,528.49 |
| CX | cortex-2 | no | $460.82 | `CrECiWAygT6qtg7Z19j2EKUYx4mvwzAT9YCqLxr3ZRF9` | $2,422.84 |
| JAAA | janus-henderson-anemoy-aaa-clo-fund | no | n/a | `Gc44oQhY3sZ2c1mundwLGjniesvJB8H8gMjikiQ1pump` | $2,210.95 |
| CARV | carv | no | n/a | `7J1jM2KHyr189u8bt3AQcnQRVHKniLxb8roEJu9Gpump` | $2,064.9 |
| CHFAU | allunity-chf | no | n/a | `8zcpaNRzmn8MxrHzC28NYfYMv9p3XkpGuL6DfZgBfork` | $1,807.38 |
| GTBTC | gate-wrapped-btc | no | n/a | `kCYkCvi9y2wVA8fCAEw8Sx2yh9CgN7D954KEgDTpump` | $1,554.03 |
| USTB | superstate-short-duration-us-government-securities-fund-ustb | no | n/a | `UstBrPkmSVUkUuDwgoeVV3LbwUZx3RLhnz6kNvepump` | $1,380.99 |
| USDP | paxos-standard | no | $36.69 | `usdpq7K6oUzDm8JCF1qAVmTUmG3WTw3g9uTkznTHBAE` | $693.11 |
| SECZ | securitize-corp | no | n/a | `CZqNK2ownyjoc4MGvCNbAC9DaYrHVQcVZm7anMGfxGs2` | $0.38 |
| VBILL | vaneck-treasury-fund | no | n/a | `UbuyEuyxrLB8BjRyWPszWyeFKEjhLkS5fGXLygdpump` | $0.27 |
| SOFID | sofiusd | no | n/a | `8MJTHMJd6yMk3L9jRNvKcPKnLYFfQcgVJvPv1RfeNmtG` | $0.25 |
| QQQON | invesco-qqq-etf-ondo-tokenized-etf | no | n/a | `8tSoN7MGscyKL8qMQ5fyFQYEBYRpuWScFAqRWBWY4wXz` | $0.25 |
| SPCXON | spacex-ondo-tokenized-stock | no | n/a | `8baVc6B4wQjNqaDeckAcosKiss5YQ3D6aPB9PZdXLDU5` | $0.21 |
| BRSRV | blackrock-daily-reinvestment-stablecoin-reserve-vehicle | no | n/a | `ArrfBCGyRsPEFpGhm75QfZE8kCT7y1or1Lrm8XuS4HcB` | $0.1 |
| USDTB | usdtb | no | n/a | `4kMiMiCze14zHfkzwmtu4rwnkVwWXNdCi2Pj11cekhhk` | $0.04 |
| TSLAON | tesla-ondo-tokenized-stock | no | n/a | `aRBpufBF1SNxwj8SiEs2GqNcKbJ8KeisNvrXXJcondo` | $0 |

## Failed Calls Grouped by Endpoint and Status

| Endpoint | Status | Count |
| --- | ---: | ---: |
| `GET /onchain/networks/{net}/tokens/{addr}/ohlcv/day` | 404 | 140 |
| `GET /onchain/networks/{net}/tokens/{addr}` | 404 | 6 |
