import SwiftUI
import UIKit
import Capacitor

public final class KiriBridgeViewController: CAPBridgeViewController {
    public override var prefersStatusBarHidden: Bool { true }

    public override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge {
        [.bottom, .top]
    }

    public override func viewDidLoad() {
        super.viewDidLoad()

        let hanji = UIColor(red: 0.965, green: 0.937, blue: 0.878, alpha: 1.0)
        view.backgroundColor = hanji
        webView?.isOpaque = false
        webView?.backgroundColor = hanji
        webView?.scrollView.backgroundColor = hanji
        webView?.scrollView.bounces = false
        webView?.scrollView.isScrollEnabled = false
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.scrollView.pinchGestureRecognizer?.isEnabled = false
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> KiriBridgeViewController {
        KiriBridgeViewController()
    }

    public func updateUIViewController(_ vc: KiriBridgeViewController, context: Context) {}
}
