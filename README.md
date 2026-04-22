# 📦 Bus Passenger UI

This is a utility repo used to generate a Docker image that is called in the GitHub repo [blog-time-again]. 

This image provides the Python functions for a FastAPI and JavaScript/HTML for UI for Kubernetes Deployment `bus-passenger-ui`.


## 🌟 Highlights

- `BusSimulation` custom resource defined in the [blog-time-again] stores desired simulation inputs in `spec`
- FastAPI service serves the UI and exposes a small API for reading and patching the `BusSimulation`
- The browser renders only data returned by the API

## ℹ️ Overview

Please refer to [CurioCopia] for the specific blog and the relevant repo(s). 

### ✍️ Authors

All repos shared in [CurioCopia] are shared under Creative Commons license for others to adopt and use it as they wish.

## 🚀 Usage

So far, the only use of this repo was to generate the resultant Docker container and use it in the relevant Kubernetes Deployment. Please refer to the eventual link repo how it is used.

## ⬇️ Installation

Build the Docker container with your preferred tool, tag and commit to your choice of registry. 

```bash
podman build -t bus-passenger-ui .
podman tag bus-passenger-ui <registry>/bus-passenger-ui
podman push <registry>/bus-passenger-ui
```

## 💭 Feedback and Contributing

Please refer to the eventual link repo.

[blog-time-again]: https://github.com/Curiocopia/blog-time-again 
[Curiocopia]: https://curiocopia.com