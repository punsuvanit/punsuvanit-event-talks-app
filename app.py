import os
import re
import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template

app = Flask(__name__)

def fetch_and_parse_release_notes():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url)
    response.raise_for_status()
    
    # Atom namespace
    namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
    root = ET.fromstring(response.content)
    
    updates = []
    update_counter = 0
    
    for entry in root.findall('atom:entry', namespaces):
        title_el = entry.find('atom:title', namespaces)
        date = title_el.text if title_el is not None else "Unknown Date"
        
        link_el = entry.find('atom:link[@rel="alternate"]', namespaces)
        if link_el is None:
            link_el = entry.find('atom:link', namespaces)
        link = link_el.attrib.get('href', '') if link_el is not None else ''
        
        content_el = entry.find('atom:content', namespaces)
        if content_el is not None and content_el.text:
            soup = BeautifulSoup(content_el.text, 'html.parser')
            
            current_type = "Update"
            current_elements = []
            
            def commit_update(type_name, elements):
                nonlocal update_counter
                if not elements:
                    return
                # Build HTML content string
                html_content = "".join(str(el) for el in elements)
                # Extract text-only content
                text_soup = BeautifulSoup(html_content, 'html.parser')
                text_content = text_soup.get_text(separator=' ').strip()
                # Clean up whitespace
                text_content = re.sub(r'\s+', ' ', text_content)
                
                # Create standard tweet text draft
                tweet_draft = f"🚀 BigQuery {type_name} ({date}): {text_content}"
                # Keep text size safe for Twitter character limits (280 max, leaving space for url)
                max_text_len = 180
                if len(text_content) > max_text_len:
                    shortened_text = text_content[:max_text_len-3] + "..."
                    tweet_draft = f"🚀 BigQuery {type_name} ({date}): {shortened_text}"
                else:
                    tweet_draft = f"🚀 BigQuery {type_name} ({date}): {text_content}"
                
                tweet_draft += f"\n\nSource: {link}"
                
                updates.append({
                    "id": f"update_{update_counter}",
                    "date": date,
                    "link": link,
                    "type": type_name,
                    "html": html_content,
                    "text": text_content,
                    "tweet_draft": tweet_draft
                })
                update_counter += 1

            for child in soup.contents:
                if child.name == 'h3':
                    commit_update(current_type, current_elements)
                    current_type = child.get_text().strip()
                    current_elements = []
                elif child.name is not None or str(child).strip():
                    current_elements.append(child)
            
            commit_update(current_type, current_elements)
            
    return updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/updates')
def get_updates():
    try:
        updates = fetch_and_parse_release_notes()
        return jsonify({
            "status": "success",
            "count": len(updates),
            "data": updates
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Bind to 0.0.0.0 and port 5001 (or 5000) for local access
    app.run(debug=True, host='0.0.0.0', port=5001)
