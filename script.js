const sources = ["Biogas", "Energy from waste", "Hydro", "Other", "Solar photovoltaics", "Solid biomass", "Wind"];
const palette = {
    "Biogas": "#bcbd22",
    "Energy from waste": "#8c564b",
    "Hydro": "#17becf",
    "Other": "#7f7f7f",
    "Solar photovoltaics": "#ff7f0e",
    "Solid biomass": "#2ca02c",
    "Wind": "#1f77b4"
};

// Load data from external JSON
d3.json("data.json").then(rawData => {
    initChart(rawData);
}).catch(err => console.error("Error loading JSON:", err));

function initChart(rawData) {
    // Dimensions 
    const margin = { top: 24, right: 32, bottom: 52, left: 92 };
    const totalW = document.getElementById('chart').clientWidth || 960;
    const totalH = 440;
    const W = totalW - margin.left - margin.right;
    const H = totalH - margin.top - margin.bottom;

    const svg = d3.select('#chart')
        .append('svg')
        .attr('width', '100%')
        .attr('viewBox', `0 0 ${totalW} ${totalH}`)
        .attr('preserveAspectRatio', 'xMidYMid meet');

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Scales 
    const x = d3.scaleLinear().domain([1990, 2024]).range([0, W]);
    const y = d3.scaleLinear().domain([0, 160000]).nice().range([H, 0]);

    // Stack 
    const stack = d3.stack().keys(sources).order(d3.stackOrderNone).offset(d3.stackOffsetNone);
    const series = stack(rawData);

    //  Clip path for sweep reveal 
    const defs = svg.append('defs');
    const clipRect = defs.append('clipPath').attr('id', 'reveal-clip')
        .append('rect')
        .attr('x', 0).attr('y', -margin.top)
        .attr('width', 0)
        .attr('height', H + margin.top + 20);

    // Grid 
    g.append('g').attr('class', 'grid')
        .call(d3.axisLeft(y)
            .tickValues([0, 20000, 40000, 60000, 80000, 100000, 120000, 140000, 160000])
            .tickSize(-W).tickFormat(''));

    //  Generators 
    const area = d3.area()
        .x(d => x(d.data.year))
        .y0(d => y(d[0]))
        .y1(d => y(d[1]))
        .curve(d3.curveMonotoneX);

    const lineGen = d3.line()
        .x(d => x(d.data.year))
        .y(d => y(d[1]))
        .curve(d3.curveMonotoneX);

    const bgWash = g.append('rect')
        .attr('x', 0).attr('y', 0)
        .attr('width', W).attr('height', H)
        .attr('fill', 'transparent')
        .style('pointer-events', 'none')
        .style('transition', 'fill 0.4s ease');

    const yearCounter = g.append('text')
        .attr('id', 'year-counter')
        .attr('x', W - 4)
        .attr('y', H - 10)
        .text('1990');

    const layerG = g.append('g').attr('clip-path', 'url(#reveal-clip)');

    const layers = layerG.selectAll('.layer')
        .data(series).join('g')
        .attr('class', d => `layer layer-${d.key.replace(/\s+/g, '-')}`);

    layers.append('path')
        .attr('class', 'area-path')
        .attr('d', area)
        .attr('fill', d => palette[d.key])
        .attr('fill-opacity', 1)
        .style('transition', 'fill 0.35s ease, fill-opacity 0.35s ease, filter 0.35s ease');

    layers.append('path')
        .attr('class', 'line-path')
        .attr('d', lineGen)
        .attr('fill', 'none')
        .attr('stroke', d => palette[d.key])
        .attr('stroke-width', 1.5)
        .style('transition', 'stroke 0.35s ease, stroke-width 0.35s ease, opacity 0.35s ease');

    const xAxis = d3.axisBottom(x).ticks(8).tickFormat(d3.format('d')).tickSize(5);
    const yAxis = d3.axisLeft(y)
        .tickValues([0, 20000, 40000, 60000, 80000, 100000, 120000, 140000, 160000])
        .tickFormat(d => d === 0 ? '0' : (d / 1000) + 'K')
        .tickSize(5);

    g.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${H})`).call(xAxis);
    g.append('g').attr('class', 'y-axis').call(yAxis);

    g.append('text').attr('class', 'axis-label')
        .attr('x', W / 2).attr('y', H + 50)
        .attr('text-anchor', 'middle').attr('font-size', '14px').text('YEAR');

    g.append('text').attr('class', 'axis-label')
        .attr('transform', 'rotate(-90)')
        .attr('x', -H / 2).attr('y', -64)
        .attr('text-anchor', 'middle').attr('font-size', '14px').text('TOTAL GENERATION (GWh)');

    const hoverLine = g.append('line').attr('class', 'hover-line').attr('y1', 0).attr('y2', H);

    const hoverDot = g.append('circle')
        .attr('r', 5)
        .attr('stroke', '#0b0d14').attr('stroke-width', 2)
        .style('opacity', 0)
        .style('pointer-events', 'none')
        .style('transition', 'cy 0.06s, cx 0.06s, fill 0.15s');

    const tooltip = document.getElementById('tooltip');
    let animDone = false;

    function applyHighlight(activeKey) {
        bgWash.attr('fill', activeKey ? palette[activeKey] + '12' : 'transparent');
        if (activeKey === null) {
            layers.each(function (d) {
                d3.select(this).select('.area-path').style('fill', palette[d.key]).style('fill-opacity', 1).style('filter', 'none');
                d3.select(this).select('.line-path').style('stroke', palette[d.key]).style('stroke-width', 1.5).style('opacity', 1);
            });
            return;
        }
        const activeIdx = sources.indexOf(activeKey);
        layers.each(function (d) {
            const layerIdx = sources.indexOf(d.key);
            const isHovered = d.key === activeKey;
            const isBelow = layerIdx < activeIdx;
            const ap = d3.select(this).select('.area-path');
            const lp = d3.select(this).select('.line-path');
            if (isHovered) {
                ap.style('fill', palette[d.key]).style('fill-opacity', 1).style('filter', `drop-shadow(0 0 14px ${palette[d.key]}aa)`);
                lp.style('stroke', palette[d.key]).style('stroke-width', 3).style('opacity', 1);
            } else if (isBelow) {
                ap.style('fill', palette[activeKey]).style('fill-opacity', 0.45).style('filter', 'none');
                lp.style('stroke', palette[activeKey]).style('stroke-width', 1).style('opacity', 0.45);
            } else {
                ap.style('fill', palette[d.key]).style('fill-opacity', 0.06).style('filter', 'none');
                lp.style('stroke', palette[d.key]).style('stroke-width', 1).style('opacity', 0.05);
            }
        });
    }

    const bisect = d3.bisector(d => d.year).left;

    g.append('rect')
        .attr('width', W).attr('height', H)
        .attr('fill', 'none').attr('pointer-events', 'all')
        .on('mousemove', function (event) {
            if (!animDone) return;
            const [mx, my] = d3.pointer(event);
            const yr = Math.round(x.invert(mx));
            const idx = Math.min(bisect(rawData, yr, 0), rawData.length - 1);
            const d = rawData[idx];
            if (!d) return;

            hoverLine.attr('x1', x(d.year)).attr('x2', x(d.year)).style('opacity', 1);

            let hoveredKey = null;
            for (let i = series.length - 1; i >= 0; i--) {
                const si = series[i];
                const pt = si[Math.min(idx, si.length - 1)];
                if (pt && my >= y(pt[1]) && my <= y(pt[0])) {
                    hoveredKey = si.key;
                    break;
                }
            }

            applyHighlight(hoveredKey);

            if (hoveredKey) {
                const si = series.find(s => s.key === hoveredKey);
                const pt = si[Math.min(idx, si.length - 1)];
                hoverDot.attr('cx', x(d.year)).attr('cy', y((pt[0] + pt[1]) / 2)).attr('fill', palette[hoveredKey]).style('opacity', 1);
            } else {
                hoverDot.style('opacity', 0);
            }

            const total = sources.reduce((s, k) => s + d[k], 0);
            let html = `<strong>${d.year}</strong>`;
            [...sources].reverse().forEach(k => {
                const dim = hoveredKey !== null && hoveredKey !== k;
                html += `<div class="tt-row" style="opacity:${dim ? 0.3 : 1}">
                    <span class="tt-source"><span class="tt-dot" style="background:${palette[k]}"></span>${k}</span>
                    <span class="tt-val">${d[k].toLocaleString('en-GB', { maximumFractionDigits: 0 })}</span>
                </div>`;
            });
            html += `<div class="tt-total"><span>TOTAL</span><span>${total.toLocaleString('en-GB', { maximumFractionDigits: 0 })} GWh</span></div>`;
            tooltip.innerHTML = html;
            tooltip.classList.add('visible');

            let tx = event.clientX + 20;
            let ty = event.clientY - 90;
            if (tx + 250 > window.innerWidth) tx = event.clientX - 260;
            if (ty < 10) ty = 10;
            tooltip.style.left = tx + 'px';
            tooltip.style.top = ty + 'px';
        })
        .on('mouseleave', function () {
            hoverLine.style('opacity', 0);
            hoverDot.style('opacity', 0);
            tooltip.classList.remove('visible');
            applyHighlight(null);
        });

    const legendEl = document.getElementById('legend');
    [...sources].reverse().forEach(key => {
        const item = document.createElement('div');
        item.className = 'legend-item';
        item.innerHTML = `<span class="legend-dot" style="background:${palette[key]}"></span><span class="legend-label">${key}</span>`;
        let active = true;
        item.addEventListener('click', () => {
            active = !active;
            item.classList.toggle('faded', !active);
            const cls = key.replace(/\s+/g, '-');
            g.selectAll(`.layer-${cls}`).selectAll('path')
                .transition().duration(400)
                .style('opacity', active ? 1 : 0);
        });
        legendEl.appendChild(item);
    });

    const ANIM_DURATION = 2800;
    setTimeout(() => {
        const t0 = performance.now();
        function frame(now) {
            const elapsed = now - t0;
            const progress = Math.min(elapsed / ANIM_DURATION, 1);
            const eased = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
            clipRect.attr('width', eased * W);
            const yr = Math.round(1990 + eased * (2024 - 1990));
            yearCounter.text(yr);
            if (progress < 1) {
                requestAnimationFrame(frame);
            } else {
                yearCounter.transition().duration(700).ease(d3.easeQuadOut).style('opacity', 0).on('end', () => yearCounter.remove());
                animDone = true;
            }
        }
        requestAnimationFrame(frame);
    }, 900);
}