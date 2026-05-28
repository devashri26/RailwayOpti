"""
IRIS - Intelligent Railway Infrastructure System
Complete AI Engine integrating all modules
"""

import json
import sys
from datetime import datetime
from typing import Dict, List

# Import all AI modules
from models.freight_optimizer import FreightOptimizer
from models.conflict_predictor import ConflictPredictor
from models.infrastructure_planner import InfrastructurePlanner
from models.decision_support import DecisionSupportSystem

class IRISAIEngine:
    """
    Main IRIS AI Engine
    Coordinates all AI modules for complete railway optimization
    """
    
    def __init__(self):
        """Initialize all AI components"""
        print("\n" + "=" * 70)
        print("🚂 IRIS - Intelligent Railway Infrastructure System")
        print("=" * 70)
        print("\n🔧 Initializing AI Components...")
        
        # Initialize modules
        self.freight_optimizer = None
        self.conflict_predictor = ConflictPredictor()
        self.infrastructure_planner = None
        self.decision_support = DecisionSupportSystem()
        
        print("✓ Conflict Predictor (LSTM + Time Series)")
        print("✓ Decision Support System (RL + Multi-Objective)")
        print("✓ Ready for Freight Optimization")
        print("✓ Ready for Infrastructure Planning")
        
        self.session_id = datetime.now().strftime("%Y%m%d_%H%M%S")
        
    def initialize_freight_optimizer(self, passenger_schedule: List[Dict], network_config: Dict):
        """Initialize freight optimizer with network data"""
        self.freight_optimizer = FreightOptimizer(passenger_schedule, network_config)
        print("✓ Freight Optimizer initialized")
    
    def initialize_infrastructure_planner(self, network_graph: Dict):
        """Initialize infrastructure planner with network graph"""
        self.infrastructure_planner = InfrastructurePlanner(network_graph)
        print("✓ Infrastructure Planner initialized")
    
    def optimize_freight_schedule(self, freight_requirements: List[Dict]) -> Dict:
        """
        Priority 1: Freight Path Optimization
        Core SIH winning solution
        """
        print("\n" + "=" * 70)
        print("🚛 FREIGHT PATH OPTIMIZATION")
        print("=" * 70)
        
        if not self.freight_optimizer:
            # Initialize with dummy data
            self.initialize_freight_optimizer(
                passenger_schedule=self._get_dummy_passenger_schedule(),
                network_config=self._get_dummy_network_config()
            )
        
        result = self.freight_optimizer.find_freight_slots(freight_requirements)
        
        # Save result
        self._save_result('freight_optimization', result)
        
        return result
    
    def predict_conflicts(self, current_trains: List[Dict], time_horizon: int = 30) -> Dict:
        """
        Priority 2: Proactive Conflict Prediction
        Predict conflicts before they happen
        """
        print("\n" + "=" * 70)
        print("🔮 PROACTIVE CONFLICT PREDICTION")
        print("=" * 70)
        
        result = self.conflict_predictor.predict_conflicts(current_trains, time_horizon)
        
        # Save result
        self._save_result('conflict_prediction', result)
        
        return result
    
    def plan_infrastructure(self, user_input: str) -> Dict:
        """
        Priority 3: Infrastructure Impact Simulator
        Natural language → Infrastructure changes → Impact analysis
        """
        print("\n" + "=" * 70)
        print("🏗️ INFRASTRUCTURE IMPACT SIMULATOR")
        print("=" * 70)
        
        if not self.infrastructure_planner:
            # Initialize with dummy network
            self.initialize_infrastructure_planner(
                network_graph=self._get_dummy_network_graph()
            )
        
        result = self.infrastructure_planner.process_natural_language(user_input)
        
        # Save result
        self._save_result('infrastructure_planning', result)
        
        return result
    
    def compare_infrastructure_scenarios(self, scenarios: List[str]) -> Dict:
        """
        Compare multiple infrastructure scenarios
        """
        if not self.infrastructure_planner:
            self.initialize_infrastructure_planner(
                network_graph=self._get_dummy_network_graph()
            )
        
        result = self.infrastructure_planner.compare_scenarios(scenarios)
        
        # Save result
        self._save_result('scenario_comparison', result)
        
        return result
    
    def get_decision_recommendations(self, conflict: Dict, context: Dict) -> Dict:
        """
        Priority 4: AI Decision Support
        Get recommendations for conflict resolution
        """
        print("\n" + "=" * 70)
        print("🤖 AI DECISION SUPPORT")
        print("=" * 70)
        
        result = self.decision_support.get_recommendations(conflict, context)
        
        # Save result
        self._save_result('decision_support', result)
        
        return result
    
    def complete_analysis(self, scenario: Dict) -> Dict:
        """
        Run complete IRIS analysis
        
        Includes:
        1. Freight optimization
        2. Conflict prediction
        3. Infrastructure planning
        4. Decision support
        """
        print("\n" + "=" * 70)
        print("🎯 COMPLETE IRIS ANALYSIS")
        print("=" * 70)
        
        results = {
            'session_id': self.session_id,
            'timestamp': datetime.now().isoformat(),
            'scenario': scenario
        }
        
        # 1. Freight Optimization
        if 'freight_requirements' in scenario:
            print("\n[1/4] Running Freight Optimization...")
            results['freight_optimization'] = self.optimize_freight_schedule(
                scenario['freight_requirements']
            )
        
        # 2. Conflict Prediction
        if 'current_trains' in scenario:
            print("\n[2/4] Running Conflict Prediction...")
            results['conflict_prediction'] = self.predict_conflicts(
                scenario['current_trains']
            )
        
        # 3. Infrastructure Planning
        if 'infrastructure_query' in scenario:
            print("\n[3/4] Running Infrastructure Planning...")
            results['infrastructure_planning'] = self.plan_infrastructure(
                scenario['infrastructure_query']
            )
        
        # 4. Decision Support
        if 'conflict' in scenario:
            print("\n[4/4] Running Decision Support...")
            results['decision_support'] = self.get_decision_recommendations(
                scenario['conflict'],
                scenario.get('context', {})
            )
        
        # Generate summary
        results['summary'] = self._generate_summary(results)
        
        # Save complete analysis
        self._save_result('complete_analysis', results)
        
        return results
    
    def _generate_summary(self, results: Dict) -> Dict:
        """Generate executive summary of analysis"""
        summary = {
            'modules_executed': [],
            'key_findings': [],
            'recommendations': []
        }
        
        if 'freight_optimization' in results:
            summary['modules_executed'].append('Freight Optimization')
            freight = results['freight_optimization']
            summary['key_findings'].append(
                f"Can schedule {freight['total_freight_trains']} freight trains"
            )
            summary['key_findings'].append(
                f"Capacity utilization: {freight['capacity_utilization']}%"
            )
        
        if 'conflict_prediction' in results:
            summary['modules_executed'].append('Conflict Prediction')
            conflicts = results['conflict_prediction']
            summary['key_findings'].append(
                f"Predicted {len(conflicts['predicted_conflicts'])} conflicts in next 30 minutes"
            )
            summary['recommendations'].extend([
                rec['recommendations'][0] for rec in conflicts.get('recommendations', [])[:2]
            ])
        
        if 'infrastructure_planning' in results:
            summary['modules_executed'].append('Infrastructure Planning')
            infra = results['infrastructure_planning']
            summary['key_findings'].append(
                f"Infrastructure change: +{infra['simulation_results']['capacity_increase_percent']}% capacity"
            )
            summary['key_findings'].append(
                f"ROI: {infra['financial_analysis']['roi_years']} years"
            )
        
        if 'decision_support' in results:
            summary['modules_executed'].append('Decision Support')
            decision = results['decision_support']
            if decision['recommendations']:
                top_rec = decision['recommendations'][0]
                summary['recommendations'].append(
                    f"Recommended action: {top_rec['action']}"
                )
        
        return summary
    
    def _save_result(self, result_type: str, result: Dict):
        """Save result to file"""
        filename = f"results/{self.session_id}_{result_type}.json"
        try:
            with open(filename, 'w') as f:
                json.dump(result, f, indent=2)
            print(f"\n💾 Results saved to: {filename}")
        except Exception as e:
            print(f"\n⚠️ Could not save results: {e}")
    
    # Dummy data generators for testing
    def _get_dummy_passenger_schedule(self) -> List[Dict]:
        """Generate dummy passenger schedule"""
        return [
            {'train_id': 'PASS_001', 'departure_time': '08:00', 'section': 'MAIN', 'priority': 9},
            {'train_id': 'PASS_002', 'departure_time': '08:45', 'section': 'MAIN', 'priority': 9},
            {'train_id': 'PASS_003', 'departure_time': '09:30', 'section': 'MAIN', 'priority': 8},
            {'train_id': 'PASS_004', 'departure_time': '10:15', 'section': 'MAIN', 'priority': 9},
        ]
    
    def _get_dummy_network_config(self) -> Dict:
        """Generate dummy network configuration"""
        return {
            'sections': ['MAIN', 'LOOP_A', 'LOOP_B'],
            'stations': ['CSMT', 'Dadar', 'Kurla', 'Thane', 'Kalyan'],
            'loops': 3,
            'max_capacity': 100
        }
    
    def _get_dummy_network_graph(self) -> Dict:
        """Generate dummy network graph"""
        return {
            'nodes': ['CSMT', 'Dadar', 'Kurla', 'Thane', 'Kalyan'],
            'edges': [
                {'from': 'CSMT', 'to': 'Dadar', 'distance': 5},
                {'from': 'Dadar', 'to': 'Kurla', 'distance': 7},
                {'from': 'Kurla', 'to': 'Thane', 'distance': 10},
                {'from': 'Thane', 'to': 'Kalyan', 'distance': 15}
            ]
        }


def demo_all_features():
    """
    Demonstration of all IRIS features
    """
    print("\n" + "=" * 70)
    print("IRIS AI ENGINE - COMPLETE DEMONSTRATION")
    print("=" * 70)
    
    # Initialize IRIS
    iris = IRISAIEngine()
    
    # Demo 1: Freight Optimization
    print("\n\n" + "=" * 40)
    print("DEMO 1: FREIGHT PATH OPTIMIZATION")
    print("=" * 40)
    
    freight_requirements = [
        {'id': 'FREIGHT_001', 'origin': 'CSMT', 'destination': 'Kalyan', 'priority': 5, 'cargo_type': 'container'},
        {'id': 'FREIGHT_002', 'origin': 'Dadar', 'destination': 'Thane', 'priority': 6, 'cargo_type': 'bulk'},
        {'id': 'FREIGHT_003', 'origin': 'Kurla', 'destination': 'Kalyan', 'priority': 4, 'cargo_type': 'express'}
    ]
    
    freight_result = iris.optimize_freight_schedule(freight_requirements)
    print(f"\n✅ Scheduled {freight_result['total_freight_trains']} freight trains")
    print(f"✅ Capacity utilization: {freight_result['capacity_utilization']}%")
    print(f"✅ Estimated revenue: ₹{freight_result['estimated_revenue']:,}")
    
    # Demo 2: Conflict Prediction
    print("\n\n" + "=" * 40)
    print("DEMO 2: PROACTIVE CONFLICT PREDICTION")
    print("=" * 40)
    
    current_trains = [
        {'train_id': 'TRAIN_101', 'current_delay': 5, 'current_station': 'Dadar', 'remaining_stations': ['Kurla', 'Thane', 'Kalyan'], 'priority': 8},
        {'train_id': 'TRAIN_102', 'current_delay': 2, 'current_station': 'CSMT', 'remaining_stations': ['Dadar', 'Kurla', 'Thane'], 'priority': 9},
        {'train_id': 'TRAIN_103', 'current_delay': 8, 'current_station': 'Kurla', 'remaining_stations': ['Thane', 'Kalyan'], 'priority': 7}
    ]
    
    prediction_result = iris.predict_conflicts(current_trains)
    print(f"\n✅ Predicted {len(prediction_result['predicted_conflicts'])} conflicts")
    print(f"✅ Confidence: {prediction_result['confidence']:.2%}")
    print(f"✅ High-risk conflicts: {prediction_result['risk_analysis']['high_risk_count']}")
    
    # Demo 3: Infrastructure Planning
    print("\n\n" + "=" * 40)
    print("DEMO 3: INFRASTRUCTURE IMPACT SIMULATOR")
    print("=" * 40)
    
    infrastructure_queries = [
        "Add loop line between Dadar and Kurla",
        "Build new platform at Thane station",
        "Electrify track from Kalyan to Kasara"
    ]
    
    for query in infrastructure_queries:
        print(f"\n📝 Query: \"{query}\"")
        infra_result = iris.plan_infrastructure(query)
        print(f"   ✅ Capacity increase: +{infra_result['simulation_results']['capacity_increase_percent']}%")
        print(f"   ✅ Cost: ₹{infra_result['financial_analysis']['total_cost']:,}")
        print(f"   ✅ ROI: {infra_result['financial_analysis']['roi_years']} years")
        print(f"   ✅ {infra_result['recommendation']}")
    
    # Demo 4: Decision Support
    print("\n\n" + "=" * 40)
    print("DEMO 4: AI DECISION SUPPORT SYSTEM")
    print("=" * 40)
    
    conflict = {
        'conflict_id': 'CONF_001',
        'type': 'track_occupancy',
        'severity': 'high',
        'trains_involved': ['TRAIN_101', 'TRAIN_102'],
        'station': 'Kurla'
    }
    
    context = {
        'network_congestion': 0.7,
        'time_of_day': 'peak_hour'
    }
    
    decision_result = iris.get_decision_recommendations(conflict, context)
    print(f"\n✅ Generated {len(decision_result['recommendations'])} recommendations")
    print(f"✅ Overall confidence: {decision_result['confidence']:.2%}")
    
    if decision_result['recommendations']:
        top_rec = decision_result['recommendations'][0]
        print(f"\n>>> TOP RECOMMENDATION:")
        print(f"   Action: {top_rec['action']}")
        print(f"   Score: {top_rec['score']:.3f}")
        print(f"   Source: {top_rec['source']}")
        print(f"   Reasoning: {top_rec.get('reasoning', 'N/A')}")
    
    # Final Summary
    print("\n\n" + "=" * 70)
    print("IRIS AI ENGINE DEMONSTRATION COMPLETE")
    print("=" * 70)
    print("\nSummary:")
    print(f"   - Freight Optimization: {freight_result['total_freight_trains']} trains scheduled")
    print(f"   - Conflict Prediction: {len(prediction_result['predicted_conflicts'])} conflicts predicted")
    print(f"   - Infrastructure Planning: 3 scenarios analyzed")
    print(f"   - Decision Support: {len(decision_result['recommendations'])} recommendations generated")
    print("\nAll AI modules working successfully!")


if __name__ == "__main__":
    # Run complete demonstration
    demo_all_features()
