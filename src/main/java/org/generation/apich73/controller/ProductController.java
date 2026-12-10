package org.generation.apich73.controller;
// Importamos SpringWeb:- SpringMVC - Asocia a peticiones de tipo GET con métodos de JAVA
import org.generation.apich73.service.ProductService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping; // Asociar con un método
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


@RestController
@RequestMapping("/api/products")
public class ProductController {
    private final ProductService service;
    @Autowired // Anotación para trabajar con un único constructor
    public ProductController(ProductService service){
        this.service = service ;
    }

    //@GetMapping
}
