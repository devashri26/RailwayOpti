from flask import Flask, request, jsonify
from flask_cors import CORS
from iris_ai_engine import IRISAIEngine
import os

app = Flask(__name__)
# Enable CORS for all routes to support local development communication
CORS(app)

# Initialize the IRIS AI engine singleton
iris = IRISAIEngine()

# Ensure results folder exists
results_dir = os.path.join(os.path.dirname(__file__), 'results')
if not os.path.exists(results_dir):
    os.makedirs(results_dir)

@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'healthy',
        'engine': 'IRIS AI Engine',
        'session_id': iris.session_id
    })

@app.route('/api/ai/freight-optimize', methods=['POST'])
def freight_optimize():
    try:
        data = request.get_json() or {}
        requirements = data.get('freight_requirements', [])
        result = iris.optimize_freight_schedule(requirements)
        return jsonify({'success': True, 'data': result})
    except Exception as e:
        print(f"Error in freight-optimize: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/ai/predict-conflicts', methods=['POST'])
def predict_conflicts():
    try:
        data = request.get_json() or {}
        current_trains = data.get('current_trains', [])
        time_horizon = data.get('time_horizon', 30)
        result = iris.predict_conflicts(current_trains, time_horizon)
        return jsonify({'success': True, 'data': result})
    except Exception as e:
        print(f"Error in predict-conflicts: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/ai/plan-infrastructure', methods=['POST'])
def plan_infrastructure():
    try:
        data = request.get_json() or {}
        query = data.get('query', '')
        if not query:
            return jsonify({'success': False, 'error': 'Missing query parameter'}), 400
        result = iris.plan_infrastructure(query)
        return jsonify({'success': True, 'data': result})
    except Exception as e:
        print(f"Error in plan-infrastructure: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/ai/decision-support', methods=['POST'])
def decision_support():
    try:
        data = request.get_json() or {}
        conflict = data.get('conflict', {})
        context = data.get('context', {})
        result = iris.get_decision_recommendations(conflict, context)
        return jsonify({'success': True, 'data': result})
    except Exception as e:
        print(f"Error in decision-support: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/ai/complete-analysis', methods=['POST'])
def complete_analysis():
    try:
        data = request.get_json() or {}
        scenario = data.get('scenario', {})
        result = iris.complete_analysis(scenario)
        return jsonify({'success': True, 'data': result})
    except Exception as e:
        print(f"Error in complete-analysis: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5001))
    print(f"\n🚀 Starting IRIS AI Flask API Server on port {port}...")
    app.run(host='0.0.0.0', port=port, debug=False)
