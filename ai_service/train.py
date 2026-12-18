"""
RoadPilot Machine Learning Training Pipeline
Trains, cross-validates, and exports the production Road Surface Anomaly Classifier.

Classes:
0: Smooth Road
1: Pothole
2: Speed Breaker
3: Rough Road
"""

import os
import json
import time
from datetime import datetime, timezone
import numpy as np
import joblib

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, ExtraTreesClassifier
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score, f1_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import RobustScaler

from ai_service.dataset_generator import build_full_dataset, CLASSES, CLASS_TO_IDX, IDX_TO_CLASS


MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
os.makedirs(MODELS_DIR, exist_ok=True)
MODEL_SAVE_PATH = os.path.join(MODELS_DIR, "roadpilot_classifier.joblib")
METADATA_SAVE_PATH = os.path.join(MODELS_DIR, "model_metadata.json")
IMPORTANCE_SAVE_PATH = os.path.join(MODELS_DIR, "feature_importance.json")


def train_and_evaluate():
    print("=" * 70)
    print("ROADPILOT AI CLASSIFIER - MODEL TRAINING & CALIBRATION PIPELINE")
    print("=" * 70)

    t0 = time.time()

    # 1. Generate / Compile Dataset
    X, y, feature_names = build_full_dataset(samples_per_class=1250, seed=42)

    # 2. Stratified Train / Test Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )
    print(f"\n[DATA SPLIT] Train: {X_train.shape[0]} samples | Test: {X_test.shape[0]} samples")
    print(f"[FEATURES] 16 Kinematic Features: {feature_names}")

    # 3. Model Candidates
    candidates = {
        "GradientBoosting": GradientBoostingClassifier(
            n_estimators=100,
            learning_rate=0.08,
            max_depth=4,
            random_state=42
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=100,
            max_depth=10,
            min_samples_split=4,
            min_samples_leaf=2,
            class_weight="balanced",
            random_state=42,
            n_jobs=1
        ),
        "ExtraTrees": ExtraTreesClassifier(
            n_estimators=100,
            max_depth=10,
            min_samples_split=4,
            class_weight="balanced",
            random_state=42,
            n_jobs=1
        )
    }

    # 4. Stratified 5-Fold Cross Validation
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    best_name = None
    best_score = -1.0
    best_model = None

    print("\n[CROSS-VALIDATION] Running 5-Fold Stratified CV on candidates...")
    for name, model in candidates.items():
        pipeline = Pipeline([
            ("scaler", RobustScaler()),
            ("clf", model)
        ])
        scores = cross_val_score(pipeline, X_train, y_train, cv=cv, scoring="f1_macro", n_jobs=-1)
        mean_score = float(np.mean(scores))
        std_score = float(np.std(scores))
        print(f"  -> {name:<18}: 5-Fold Macro F1 = {mean_score:.4f} (+/- {std_score:.4f})")

        if mean_score > best_score:
            best_score = mean_score
            best_name = name
            best_model = pipeline

    print(f"\n[CHAMPION MODEL] Selected: {best_name} with Macro F1 = {best_score:.4f}")

    # 5. Fit Champion Model on Full Train Set
    print("\n[TRAINING] Fitting champion pipeline on complete training set...")
    best_model.fit(X_train, y_train)

    # 6. Evaluate on Holdout Test Set
    y_pred = best_model.predict(X_test)
    y_proba = best_model.predict_proba(X_test)

    test_acc = float(accuracy_score(y_test, y_pred))
    test_f1 = float(f1_score(y_test, y_pred, average="macro"))
    cm = confusion_matrix(y_test, y_pred).tolist()
    report = classification_report(y_test, y_pred, target_names=CLASSES, output_dict=True)

    print("\n" + "=" * 50)
    print("HOLDOUT TEST RESULTS (Unseen Validation Data)")
    print("=" * 50)
    print(f"Accuracy:  {test_acc * 100:.2f}%")
    print(f"Macro F1:  {test_f1:.4f}")
    print("\nDetailed Per-Class Performance:")
    for cls in CLASSES:
        cls_rep = report[cls]
        print(f"  {cls:<15}: Precision={cls_rep['precision']:.3f} | Recall={cls_rep['recall']:.3f} | F1={cls_rep['f1-score']:.3f} (N={cls_rep['support']})")

    print("\nConfusion Matrix:")
    print("                 Pred: Smooth | Pothole | SpeedBrk | Rough")
    for i, row in enumerate(cm):
        print(f"  True {CLASSES[i]:<12}: {row[0]:>6} | {row[1]:>7} | {row[2]:>8} | {row[3]:>5}")

    # 7. Extract Feature Importances
    clf_step = best_model.named_steps["clf"]
    if hasattr(clf_step, "feature_importances_"):
        importances = clf_step.feature_importances_
        feature_importance_ranking = sorted(
            [{"feature": f, "importance": round(float(imp), 4)} for f, imp in zip(feature_names, importances)],
            key=lambda x: x["importance"],
            reverse=True
        )
        print("\nTop 8 Most Discriminative Kinematic Features:")
        for idx, item in enumerate(feature_importance_ranking[:8]):
            print(f"  #{idx+1}: {item['feature']:<22} (Importance: {item['importance']*100:.2f}%)")
    else:
        feature_importance_ranking = []

    # 8. Serialize Trained Model Artifacts
    print(f"\n[EXPORT] Saving model artifact to: {MODEL_SAVE_PATH}")
    joblib.dump(best_model, MODEL_SAVE_PATH)

    # 9. Save Metadata & Calibration Registry
    metadata = {
        "modelName": f"RoadPilot-{best_name}-Classifier",
        "algorithm": best_name,
        "classes": CLASSES,
        "classToIdx": CLASS_TO_IDX,
        "idxToClass": {str(k): v for k, v in IDX_TO_CLASS.items()},
        "featureNames": feature_names,
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "totalSamples": int(X.shape[0]),
        "trainSamples": int(X_train.shape[0]),
        "testSamples": int(X_test.shape[0]),
        "metrics": {
            "testAccuracy": round(test_acc, 4),
            "testMacroF1": round(test_f1, 4),
            "cvMacroF1": round(best_score, 4),
            "confusionMatrix": cm,
            "classificationReport": report
        },
        "modelStatus": "TRAINED_PRODUCTION",
        "modelVersion": "v1.0-calibrated"
    }

    with open(METADATA_SAVE_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)
    print(f"[EXPORT] Saved metadata to: {METADATA_SAVE_PATH}")

    with open(IMPORTANCE_SAVE_PATH, "w", encoding="utf-8") as f:
        json.dump(feature_importance_ranking, f, indent=2)
    print(f"[EXPORT] Saved feature rankings to: {IMPORTANCE_SAVE_PATH}")

    # 10. Self-Test Serialized Model
    print("\n[VERIFICATION] Verifying model load and inference from disk...")
    loaded_model = joblib.load(MODEL_SAVE_PATH)
    sample_test_pred = loaded_model.predict(X_test[:5])
    sample_test_proba = loaded_model.predict_proba(X_test[:5])
    assert len(sample_test_pred) == 5
    assert sample_test_proba.shape == (5, 4)

    total_time = round(time.time() - t0, 2)
    print(f"SUCCESS: RoadPilot AI model training completed and verified in {total_time}s!")
    print("=" * 70)


if __name__ == "__main__":
    train_and_evaluate()
