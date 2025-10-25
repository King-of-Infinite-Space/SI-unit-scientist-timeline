#!/bin/bash

# Script to test ALL Wikipedia links using curl by extracting from the data file
# This should avoid some of the bot protection issues

echo "Testing ALL SI Unit Wikipedia Links with curl"
echo "============================================="

# Extract all person links from the JavaScript data file
echo "Extracting person links from data file..."
person_links=$(grep -o '"link": "[^"]*"' ../public/data/consolidated_data.js | cut -d'"' -f4)

echo ""
echo "Testing ALL Person Links:"
echo "------------------------"

success_count=0
total_count=0

while IFS= read -r link; do
    if [ -n "$link" ]; then
        name=$(basename "$link" | sed 's/_/ /g')
        echo -n "Testing $name: "
        
        status=$(curl -s -o /dev/null -w "%{http_code}" -L \
            -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" \
            "$link")
        
        total_count=$((total_count + 1))
        
        if [ "$status" = "200" ]; then
            echo "✓ SUCCESS ($status)"
            success_count=$((success_count + 1))
        elif [ "$status" = "404" ]; then
            echo "✗ NOT FOUND ($status)"
        elif [ "$status" = "301" ] || [ "$status" = "302" ]; then
            echo "⚠ REDIRECT ($status)"
            # Count redirects as success since they usually lead to the right page
            success_count=$((success_count + 1))
        else
            echo "? UNKNOWN ($status)"
        fi
    fi
done <<< "$person_links"

echo ""
echo "Person Links Summary: $success_count/$total_count working"

# Now test all unit links by extracting unit names from the data
echo ""
echo "Extracting unit names from data file..."
unit_names=$(grep -o '"name": "[^"]*"' ../public/data/consolidated_data.js | grep -A1 -B1 '"symbol"' | grep '"name"' | cut -d'"' -f4 | sort -u)

echo ""
echo "Testing ALL Unit Links (format: UnitName_(unit)):"
echo "------------------------------------------------"

unit_success=0
unit_total=0

while IFS= read -r unit; do
    if [ -n "$unit" ]; then
        unit_total=$((unit_total + 1))
        
        # Special case for Celsius
        if [[ "$unit" == *"Celsius"* ]]; then
            url="https://en.wikipedia.org/wiki/Celsius"
        else
            # Clean the unit name and create the (unit) format URL
            clean_unit=$(echo "$unit" | sed 's/ /_/g')
            url="https://en.wikipedia.org/wiki/${clean_unit}_(unit)"
        fi
        
        echo -n "Testing $unit: "
        
        status=$(curl -s -o /dev/null -w "%{http_code}" -L \
            -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" \
            "$url")
        
        if [ "$status" = "200" ]; then
            echo "✓ SUCCESS ($status)"
            unit_success=$((unit_success + 1))
        elif [ "$status" = "404" ]; then
            echo "✗ NOT FOUND ($status) - URL: $url"
        elif [ "$status" = "301" ] || [ "$status" = "302" ]; then
            echo "⚠ REDIRECT ($status)"
            unit_success=$((unit_success + 1))
        else
            echo "? UNKNOWN ($status)"
        fi
    fi
done <<< "$unit_names"

echo ""
echo "Unit Links Summary: $unit_success/$unit_total working"

# Test physical quantity links
echo ""
echo "Extracting physical quantities from data file..."
quantities=$(grep -o '"quantity": "[^"]*"' ../public/data/consolidated_data.js | cut -d'"' -f4 | sort -u)

echo ""
echo "Testing ALL Physical Quantity Links:"
echo "-----------------------------------"

quantity_success=0
quantity_total=0

while IFS= read -r quantity; do
    if [ -n "$quantity" ]; then
        quantity_total=$((quantity_total + 1))
        
        # Convert spaces to underscores for URL
        clean_quantity=$(echo "$quantity" | sed 's/ /_/g')
        url="https://en.wikipedia.org/wiki/${clean_quantity}"
        
        echo -n "Testing $quantity: "
        
        status=$(curl -s -o /dev/null -w "%{http_code}" -L \
            -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" \
            "$url")
        
        if [ "$status" = "200" ]; then
            echo "✓ SUCCESS ($status)"
            quantity_success=$((quantity_success + 1))
        elif [ "$status" = "404" ]; then
            echo "✗ NOT FOUND ($status) - URL: $url"
        elif [ "$status" = "301" ] || [ "$status" = "302" ]; then
            echo "⚠ REDIRECT ($status)"
            quantity_success=$((quantity_success + 1))
        else
            echo "? UNKNOWN ($status)"
        fi
    fi
done <<< "$quantities"

echo ""
echo "Physical Quantity Links Summary: $quantity_success/$quantity_total working"

echo ""
echo "============================================="
echo "OVERALL SUMMARY:"
echo "Person Links:    $success_count/$total_count working"
echo "Unit Links:      $unit_success/$unit_total working"  
echo "Quantity Links:  $quantity_success/$quantity_total working"

total_links=$((total_count + unit_total + quantity_total))
total_working=$((success_count + unit_success + quantity_success))
echo "TOTAL:           $total_working/$total_links working"

echo ""
echo "Legend:"
echo "✓ SUCCESS = Page loads correctly (HTTP 200)"
echo "✗ NOT FOUND = Page doesn't exist (HTTP 404)" 
echo "⚠ REDIRECT = Page redirects (HTTP 301/302) - Usually OK"
echo "? UNKNOWN = Other HTTP status code"