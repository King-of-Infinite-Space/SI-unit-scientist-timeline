var viewport = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
}

runHistoryTimeline()

var contentEl = document.getElementById('content')

contentEl.addEventListener('scroll', function () {
  updateViewport()
  document.getElementById('ruler').style.top = viewport.top + 'px'
})

window.addEventListener('resize', updateViewport)

function updateViewport() {
  viewport.left = contentEl.scrollLeft
  viewport.top = contentEl.scrollTop
  viewport.width = contentEl.clientWidth
  viewport.height = contentEl.clientHeight
}

function initTimeline(data) {
  updateViewport()

  data.people = data.people
    .filter(function (p) {
      return p.to - p.from >= 0
    })
    .sort(function (a, b) {
      return a.from - b.from // Sort oldest first
    })

  data.people.forEach(function (p, index) {
    p.index = index
  })

  drawTimeline(data)
  document.body.classList.remove('loading')
}

async function runHistoryTimeline() {
  try {
    const response = await fetch('src/data.json')
    const data = await response.json()
    initTimeline(data)
  } catch (error) {
    console.error('Failed to load timeline data:', error)
  }
}

function drawTimeline(data) {
  var people = data.people
  if (!people.length) {
    return
  }

  document.querySelector('.people-count').textContent = people.length

  var minYear = data.minYear
  var maxYear = data.maxYear

  // Calculate dynamic row height to fit all rows in viewport
  var availableHeight = viewport.height - 100 // Leave space for header and legend
  var dynamicRowH = Math.max(
    12,
    Math.floor(availableHeight / people.length) - 2
  )
  var dynamicRowSpacing = dynamicRowH + 2

  var totalRange = maxYear - minYear
  var minWidth = 900
  var width = Math.max(totalRange * 2.56, viewport.width || minWidth, minWidth)
  var interRowMargin = Math.max(2, dynamicRowSpacing - dynamicRowH) // keep same gap above first bar
  var topMargin = interRowMargin
  var chartHeight =
    topMargin +
    (people.length > 0 ? (people.length - 1) * dynamicRowSpacing : 0) +
    dynamicRowH

  // Timeline with oldest on the left
  var x = d3.scale.linear().domain([minYear, maxYear]).range([0, width])

  var tickCount =
    totalRange > 0 ? Math.min(Math.max(Math.round(totalRange / 25), 4), 20) : 4
  var xAxis = d3.svg
    .axis()
    .scale(x)
    .orient('top')
    .ticks(tickCount)
    .tickFormat(d3.format('d'))

  var ruler = d3.select('#ruler svg').attr('width', width).attr('height', 25)
  ruler.selectAll('*').remove()
  var axisGroup = ruler
    .append('g')
    .attr('class', 'axis')
    .attr('transform', translate(0, 24))
    .call(xAxis)

  axisGroup.selectAll('.tick text').text(function (d) {
    return d === minYear || d === maxYear ? '' : d
  })

  var chart = d3.select('#chart')
  chart.selectAll('*').remove()
  chart.attr('width', width).attr('height', chartHeight)

  var barWidth = function (person) {
    // Width proportional to lifespan duration
    var span = x(person.to) - x(person.from)
    return Math.max(span, 2) // Minimum width of 2px
  }

  var bar = chart
    .selectAll('g.person')
    .data(people)
    .enter()
    .append('g')
    .attr('class', 'person')
    .attr('transform', function (d) {
      return translate(x(d.from), topMargin + d.index * dynamicRowSpacing)
    })
    .style('cursor', 'pointer')

  bar
    .append('rect')
    .attr('width', function (d) {
      return barWidth(d)
    })
    .attr('height', dynamicRowH)
    .attr('rx', 3)
    .attr('ry', 3)
    .attr('fill', function (d) {
      return data.legendColors[d[data.legendKey]]
    })

  // Simple tooltip for basic info
  bar.append('title').text(function (d) {
    return d.name + ' (' + d.from + '-' + d.to + ')'
  })

  var renderTitle = function (d) {
    var styles = [
      'font: 15px sans-serif',
      'display: block',
      'margin: 0',
      'margin-left: 8px',
      'line-height: ' + dynamicRowH + 'px',
      'max-width: ' + Math.max(barWidth(d) - 12, 150) + 'px',
      'text-decoration: none',
      'white-space: nowrap',
      'overflow: hidden',
      'text-overflow: ellipsis',
      'color: black',
      'pointer-events: none',
    ]
    var label = d.name
    return '<span style="' + styles.join(';') + '">' + label + '</span>'
  }

  bar
    .append('foreignObject')
    .attr('width', function (d) {
      return Math.max(barWidth(d), 160)
    })
    .attr('height', dynamicRowH)
    .append('xhtml:body')
    .html(renderTitle)

  // Add click handler for popup
  bar.on('click', function (d) {
    d3.event.stopPropagation()
    showPersonPopup(d)
  })

  // Create color legend (ordered by descending count, with counts shown)
  createColorLegend(people, data.legendColors, data.legendKey)
}

function createColorLegend(people, legendColors, key) {
  // Remove existing legend
  d3.select('#legend').remove()

  // Count occurrences by key (e.g., country)
  var counts = {}
  people.forEach(function (p) {
    var v = p[key]
    if (typeof v === 'undefined' || v === null) {
      return
    }
    counts[v] = (counts[v] || 0) + 1
  })

  // Sort items by descending count, then alphabetically for ties
  var items = Object.keys(counts).sort(function (a, b) {
    if (counts[b] !== counts[a]) return counts[b] - counts[a]
    return a < b ? -1 : a > b ? 1 : 0
  })

  var legend = d3
    .select('#container')
    .append('div')
    .attr('id', 'legend')
    .style('position', 'absolute')
    .style('bottom', '20px')
    .style('left', '20px')
    .style('background', 'rgba(255,255,255,0.95)')
    .style('padding', '15px')
    .style('border-radius', '8px')
    .style('box-shadow', '0 2px 10px rgba(0,0,0,0.2)')
    .style('z-index', '1000')
    .style('max-height', '400px')
    .style('overflow-y', 'auto')
    .style('font-size', '13px')
    .style('font-family', 'sans-serif')

  legend
    .append('div')
    .style('font-weight', 'bold')
    .style('margin-bottom', '8px')
    .style('font-size', '13px')
    .text(key.charAt(0).toUpperCase() + key.slice(1))

  var legendItems = legend
    .selectAll('.legend-item')
    .data(items)
    .enter()
    .append('div')
    .attr('class', 'legend-item')
    .style('margin', '8px 0 0')
    .style('display', 'flex')
    .style('align-items', 'center')

  legendItems
    .append('div')
    .style('width', '16px')
    .style('height', '16px')
    .style('margin-right', '8px')
    .style('border-radius', '3px')
    .style('flex-shrink', '0')
    .style('background-color', function (d) {
      return legendColors[d]
    })

  legendItems.append('span').text(function (d) {
    return d + ' (' + counts[d] + ')'
  })
}

function closePopup(skipTransition) {
  var popup = d3.select('#popup')
  if (popup.empty()) {
    return
  }

  d3.select('body').on('click.popup', null)

  if (skipTransition) {
    popup.remove()
    return
  }

  popup
    .transition()
    .duration(100)
    .style('opacity', 0)
    .each('end', function () {
      d3.select(this).remove()
    })
}

function showPersonPopup(person) {
  // Remove existing popup
  closePopup(true)

  // Extract physical quantity from unit string
  var unitParts = person.unit.split(' - ')
  var unitSymbol = unitParts[0] || person.unit
  var physicalQuantity = unitParts[1] || 'Physical quantity'

  var popup = d3
    .select('body')
    .append('div')
    .attr('id', 'popup')
    .style('position', 'absolute')
    .style('left', '50%')
    .style('bottom', '20px')
    .style('transform', 'translateX(-50%)')
    .style('background', 'rgba(255,255,255,0.95)')
    .style('border-radius', '8px')
    .style('padding', '15px')
    .style('box-shadow', '0 2px 10px rgba(0,0,0,0.2)')
    .style('z-index', '2000')
    .style('max-width', '300px')
    .style('font-family', 'sans-serif')
    .style('font-size', '13px')
    .style('pointer-events', 'auto')
    .style('opacity', 0)

  popup.transition().duration(200).style('opacity', 1)

  // Name as clickable link
  popup
    .append('div')
    .style('margin-bottom', '8px')
    .html(
      '<strong>Name:</strong> <a href="' +
        person.link +
        '" target="_blank" style="color: #0066cc; text-decoration: none; font-weight: bold; font-size: 13px;">' +
        person.name +
        '</a>'
    )

  popup
    .append('div')
    .style('margin-bottom', '8px')
    .html('<strong>Years:</strong> ' + person.from + ' - ' + person.to)

  popup
    .append('div')
    .style('margin-bottom', '8px')
    .html('<strong>Country:</strong> ' + person.country)

  // Unit as clickable link - use unitLink if available, otherwise generate
  var unitLink = person.unitLink
  if (!unitLink) {
    var unitName = unitSymbol.split('(')[0].trim()
    if (unitName.toLowerCase().includes('celsius')) {
      unitLink = 'https://en.wikipedia.org/wiki/Celsius'
    } else {
      unitLink = 'https://en.wikipedia.org/wiki/' + unitName + '_(unit)'
    }
  }

  popup
    .append('div')
    .style('margin-bottom', '8px')
    .html(
      '<strong>Unit:</strong> <a href="' +
        unitLink +
        '" target="_blank" style="color: #0066cc; text-decoration: none;">' +
        unitSymbol +
        '</a>'
    )

  // Physical quantity as clickable link - use quantityLink if available, otherwise generate
  var quantityLink = person.quantityLink
  if (!quantityLink) {
    var quantitySearchTerm = physicalQuantity.replace(/\s+/g, '_')
    if (physicalQuantity.includes('absorbed dose')) {
      quantityLink = 'https://en.wikipedia.org/wiki/Absorbed_dose'
    } else if (physicalQuantity.includes('energy, work, heat')) {
      quantityLink = 'https://en.wikipedia.org/wiki/Energy'
    } else {
      quantityLink = 'https://en.wikipedia.org/wiki/' + quantitySearchTerm
    }
  }

  popup
    .append('div')
    .style('margin-bottom', '0px')
    .html(
      '<strong>Physical Quantity:</strong> <a href="' +
        quantityLink +
        '" target="_blank" style="color: #0066cc; text-decoration: none;">' +
        physicalQuantity +
        '</a>'
    )

  popup.on('click', function () {
    d3.event.stopPropagation()
  })

  // Close popup when clicking outside
  setTimeout(function () {
    d3.select('body').on('click.popup', function () {
      if (!d3.event.target.closest('#popup')) {
        closePopup()
      }
    })
  }, 100)
}

function translate(x, y) {
  return 'translate(' + x + ',' + y + ')'
}
