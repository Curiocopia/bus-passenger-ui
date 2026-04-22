import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from kubernetes import client, config
from kubernetes.client.exceptions import ApiException
from pydantic import BaseModel, Field


GROUP = "demo.sync"
VERSION = "v1alpha1"
PLURAL = "bussimulations"
NAMESPACE = os.getenv("POD_NAMESPACE", "default")
SIMULATION_NAME = os.getenv("SIMULATION_NAME", "passenger-demo")
STATIC_DIR = Path(__file__).parent / "static"


class SimulationUpdate(BaseModel):
    busCount: int = Field(ge=2, le=120)
    stationCount: int = Field(ge=2, le=60)
    epochDurationMinutes: float = Field(gt=0)
    arrivalRatePerMinute: float = Field(ge=0)
    boardingMinutesPerPassenger: float = Field(gt=0)
    speedPerMinute: float = Field(gt=0)
    paused: bool = False


def load_kubernetes() -> None:
    try:
        config.load_incluster_config()
    except config.ConfigException:
        config.load_kube_config()


load_kubernetes()
api = client.CustomObjectsApi()
app = FastAPI(title="Passenger Bus Sync UI API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


def get_simulation() -> dict:
    try:
        return api.get_namespaced_custom_object(
            group=GROUP,
            version=VERSION,
            namespace=NAMESPACE,
            plural=PLURAL,
            name=SIMULATION_NAME,
        )
    except ApiException as exc:
        raise HTTPException(status_code=exc.status, detail=exc.body) from exc


def patch_simulation(body: dict) -> dict:
    try:
        return api.patch_namespaced_custom_object(
            group=GROUP,
            version=VERSION,
            namespace=NAMESPACE,
            plural=PLURAL,
            name=SIMULATION_NAME,
            body=body,
        )
    except ApiException as exc:
        raise HTTPException(status_code=exc.status, detail=exc.body) from exc


def merged_spec_patch(spec_updates: dict) -> dict:
    resource = get_simulation()
    current_spec = resource.get("spec", {})
    merged_spec = {**current_spec, **spec_updates}
    return patch_simulation({"spec": merged_spec})


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/simulation")
def read_simulation() -> dict:
    resource = get_simulation()
    return {
        "metadata": {
            "name": resource["metadata"]["name"],
            "generation": resource["metadata"].get("generation", 0),
        },
        "spec": resource.get("spec", {}),
        "status": resource.get("status", {}),
    }


@app.patch("/api/simulation")
def update_simulation(payload: SimulationUpdate) -> dict:
    return merged_spec_patch(payload.model_dump())


@app.post("/api/reset")
def reset_simulation() -> dict:
    resource = get_simulation()
    next_reset_nonce = int(resource.get("spec", {}).get("resetNonce", 0)) + 1
    return merged_spec_patch({"resetNonce": next_reset_nonce})
