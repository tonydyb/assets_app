(function () {
  const AM = (window.AssetManager = window.AssetManager || {});
  const { useEffect, useMemo, useState } = React;
  const {
    SUPPORTED_CURRENCIES, buildRateIndex, convertAmount, formatAmount,
    toNumber, translate, useAppLanguage
  } = AM;
  function DashboardPage() {
    const [rows, setRows] = useState([]);
    const [language, setLanguage] = useAppLanguage();
    const [displayCurrency, setDisplayCurrency] = useState('USD');
    const [rates, setRates] = useState([]);
    const t = (key) => translate(language, key);

    const valuation = useMemo(() => {
      const rateIndex = buildRateIndex(rates);
      const totals = new Map();
      let excludedCount = 0;
      let total = 0;
      rows.forEach((a) => {
        const amount = toNumber(a.amount, 0);
        const from = String(a.currency || '').toUpperCase();
        const converted = convertAmount(amount, from, displayCurrency, rateIndex);
        if (converted === null) {
          excludedCount += 1;
          return;
        }
        total += converted;
        const key = a.type_id;
        const group = totals.get(key) || { name: a.type, value: 0 };
        group.value += converted;
        totals.set(key, group);
      });
      const groups = [...totals.values()].sort((a, b) => b.value - a.value);
      if (groups.length > 6) {
        const rest = groups.splice(5);
        groups.push({ other: true, value: rest.reduce((sum, g) => sum + g.value, 0) });
      }
      const colors = ['#0b1c30', '#006c49', '#cba72f', '#76777d', '#949eb8', '#99654c'];
      let end = 0;
      const segments = total <= 0 ? [] : groups.map((group, index) => {
        const share = group.value / total * 100;
        const start = end;
        end = index === groups.length - 1 ? 100 : start + share;
        const color = colors[index];
        return { ...group, color, percent: Math.round(share), stop: `${color} ${start}% ${end}%` };
      });
      return { total, excludedCount, segments };
    }, [rows, displayCurrency, rates]);

    const currencySymbol = {
      JPY: '¥',
      CNY: '¥',
      USD: '$',
    };
    const latestSnapshotDate = rows[0] && rows[0].date ? rows[0].date : '-';

    useEffect(() => {
      (async () => {
        const [assets, settings, exchangeRates] = await Promise.all([
          window.api.getLatestAssets(),
          window.api.getSettings(),
          window.api.getExchangeRates(),
        ]);
        const lang = settings && settings['app.language'] ? settings['app.language'] : 'en-US';
        const disp =
          settings && settings['app.display_currency']
            ? String(settings['app.display_currency']).toUpperCase()
            : 'USD';
        const usedDisplayCurrency = SUPPORTED_CURRENCIES.includes(disp) ? disp : 'USD';

        setRows(assets);
        setLanguage(lang);
        setDisplayCurrency(usedDisplayCurrency);
        setRates(exchangeRates || []);
      })();
    }, [setLanguage]);

    return (
      <div className="page-stack">
        <section className="hero-card">
          <div className="eyebrow">{t('totalAsset')}</div>
          <div className="hero-total">
            <span id="totalAsset">
              {`${currencySymbol[displayCurrency] || ''}${Math.round(valuation.total).toLocaleString()}`}
              {valuation.excludedCount > 0 ? ` (${t('partial')})` : ''}
            </span>
            <span className="hero-currency">{displayCurrency}</span>
          </div>
        </section>

        <div className="dashboard-bento">
          <div className="dashboard-breakdown">
            <section className="app-card breakdown-card">
              <div className="card-header">
                <h2>{t('assetBreakdown')}</h2>
                <a className="text-link" href="assets.html">{t('viewAssets')} →</a>
              </div>
              <div className="table-scroll">
                <table id="recentAssets">
                  <thead>
                    <tr>
                      <th>{t('type')}</th>
                      <th>{t('amount')}</th>
                      <th>{t('currency')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 10).map((r) => (
                      <tr key={r.id || `${r.date}-${r.type_id}-${r.currency}`}>
                        <td><span className="type-pill">{r.type || ''}</span></td>
                        <td>{formatAmount(r.amount || 0)}</td>
                        <td>{r.currency || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="dashboard-actions">
              <div className="info-card muted">
                <span>
                  <span className="metric-label">{t('rebalanceDate')}</span>
                  <strong>{latestSnapshotDate}</strong>
                </span>
                <span className="info-icon">○</span>
              </div>
              <a className="info-card dark" href="rebalance.html">
                <span>
                  <span className="metric-label">{t('quickAction')}</span>
                  <strong>{t('addNewRebalance')}</strong>
                </span>
                <span className="info-icon">＋</span>
              </a>
            </div>
          </div>

          <section className="app-card allocation-card">
            <div className="card-header">
              <h2>{t('assetAllocation')}</h2>
            </div>
            <div className="allocation-preview">
              {valuation.excludedCount > 0 && <p>{t('partialAllocation')}</p>}
              {valuation.segments.length > 0 ? <div className="allocation-ring" style={{
                '--ring-fill': `conic-gradient(${valuation.segments.map(item => item.stop).join(', ')})`,
              }}>
                <span>{t('total')}</span>
                <strong>100%</strong>
              </div> : <p>{t('emptyAllocation')}</p>}
              <div className="allocation-list">
                {valuation.segments.map((item, index) => (
                  <div key={`${item.name}-${index}`} className="allocation-row">
                    <span><i style={{ backgroundColor: item.color }} />{item.other ? t('allocationOthers') : item.name || t('type')}</span>
                    <strong>{item.percent}%</strong>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

      </div>
    );
  }
  AM.DashboardPage = DashboardPage;
})();
